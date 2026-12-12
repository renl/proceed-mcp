// Native lifetime exclusion for the dedicated stable lock object.
//
// Source only in this checkpoint. Build target (row 13): prebuilds/win32-x64/
// proceed-ownership.node with NAPI_VERSION=8. No build, load or native behavior
// is claimed here.
//
// The addon opens one existing object relative to a verified state-directory
// handle with data-read access, no sharing, open-existing disposition, no
// inheritance and reparse refusal. It verifies the directory and lock identities
// by volume serial and file ID, reads the persisted generation, and roots the
// lock handle in this process outside garbage collection. There is no unlink,
// delete, rename, duplicate or inherit path. The handle is closed only by the
// explicit close export, or by Windows at process termination.
#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#endif

#include <node_api.h>
#include <windows.h>
#include <winternl.h>

#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>

namespace {

constexpr ULONG kFileDirectoryFile = 0x00000001;
constexpr ULONG kFileNonDirectoryFile = 0x00000040;
constexpr ULONG kFileSynchronousIoNonAlert = 0x00000020;
constexpr ULONG kFileOpenReparsePoint = 0x00200000;
constexpr ULONG kFileOpen = 1;
constexpr ULONG kShareNone = 0;
constexpr ULONG kDirectoryDesiredAccess =
    FILE_READ_ATTRIBUTES | FILE_TRAVERSE | FILE_LIST_DIRECTORY | SYNCHRONIZE;
constexpr ULONG kLockDesiredAccess = FILE_READ_DATA | FILE_READ_ATTRIBUTES | SYNCHRONIZE;
constexpr ULONG kTraverseShare = FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE;
constexpr DWORD kGenerationMax = 128;
constexpr DWORD kPathMax = 32768;

constexpr NTSTATUS kStatusSharingViolation = static_cast<NTSTATUS>(0xC0000043L);
constexpr NTSTATUS kStatusObjectNameNotFound = static_cast<NTSTATUS>(0xC0000034L);
constexpr NTSTATUS kStatusObjectPathNotFound = static_cast<NTSTATUS>(0xC000003AL);
constexpr NTSTATUS kStatusReparsePointEncountered = static_cast<NTSTATUS>(0xC000050BL);

// One process holds one lifetime lock. The handle is a file-scope static so it
// stays rooted outside JavaScript garbage collection for the process lifetime.
HANDLE g_lock_handle = INVALID_HANDLE_VALUE;

// Declared here because the user-mode SDK does not promise this prototype in
// winternl.h. Link ntdll.lib when building the prebuilt.
extern "C" NTSYSAPI NTSTATUS NTAPI NtCreateFile(
    PHANDLE FileHandle,
    ACCESS_MASK DesiredAccess,
    POBJECT_ATTRIBUTES ObjectAttributes,
    PIO_STATUS_BLOCK IoStatusBlock,
    PLARGE_INTEGER AllocationSize,
    ULONG FileAttributes,
    ULONG ShareAccess,
    ULONG CreateDisposition,
    ULONG CreateOptions,
    PVOID EaBuffer,
    ULONG EaLength);

void Throw(napi_env env, const char* code, const char* message) {
  napi_throw_error(env, code, message);
}

bool GetWide(napi_env env, napi_value value, std::wstring* out) {
  size_t length = 0;
  if (napi_get_value_string_utf16(env, value, nullptr, 0, &length) != napi_ok) return false;
  std::u16string buffer(length + 1, u'\0');
  size_t copied = 0;
  if (napi_get_value_string_utf16(env, value, buffer.data(), buffer.size(), &copied) != napi_ok) {
    return false;
  }
  out->assign(buffer.begin(), buffer.begin() + copied);
  return true;
}

bool GetUtf8(napi_env env, napi_value value, std::string* out) {
  size_t length = 0;
  if (napi_get_value_string_utf8(env, value, nullptr, 0, &length) != napi_ok) return false;
  std::vector<char> buffer(length + 1);
  size_t copied = 0;
  if (napi_get_value_string_utf8(env, value, buffer.data(), buffer.size(), &copied) != napi_ok) {
    return false;
  }
  out->assign(buffer.data(), copied);
  return true;
}

bool IsGenerationChar(char value) {
  return (value >= 'A' && value <= 'Z') || (value >= 'a' && value <= 'z') ||
         (value >= '0' && value <= '9') || value == '.' || value == '_' || value == '-';
}

bool ValidGeneration(const std::string& value) {
  if (value.empty() || value.size() > kGenerationMax) return false;
  for (const char candidate : value) {
    if (!IsGenerationChar(candidate)) return false;
  }
  return true;
}

std::wstring FullPath(const std::wstring& path) {
  std::vector<wchar_t> buffer(kPathMax);
  const DWORD length = GetFullPathNameW(path.c_str(), static_cast<DWORD>(buffer.size()),
                                        buffer.data(), nullptr);
  if (length == 0 || length >= buffer.size()) return std::wstring();
  return std::wstring(buffer.data(), length);
}

std::wstring VolumeRoot(const std::wstring& full_path) {
  if (full_path.size() >= 3 && full_path[1] == L':' &&
      (full_path[2] == L'\\' || full_path[2] == L'/')) {
    return full_path.substr(0, 3);
  }
  return std::wstring();
}

std::wstring ParentPath(const std::wstring& full_path) {
  const size_t separator = full_path.find_last_of(L"\\/");
  if (separator == std::wstring::npos) return std::wstring();
  if (separator == 2 && full_path.size() >= 3 && full_path[1] == L':') {
    return full_path.substr(0, 3);
  }
  return full_path.substr(0, separator);
}

std::wstring BaseName(const std::wstring& full_path) {
  const size_t separator = full_path.find_last_of(L"\\/");
  return separator == std::wstring::npos ? full_path : full_path.substr(separator + 1);
}

bool ReadAttributes(HANDLE handle, DWORD* attributes) {
  BY_HANDLE_FILE_INFORMATION info{};
  if (!GetFileInformationByHandle(handle, &info)) return false;
  *attributes = info.dwFileAttributes;
  return true;
}

struct Identity {
  std::string volume_serial;
  std::string file_id;
  ULONGLONG volume_value = 0;
};

std::string Hex64(ULONGLONG value) {
  char buffer[17] = {};
  std::snprintf(buffer, sizeof(buffer), "%016llx", static_cast<unsigned long long>(value));
  return std::string(buffer);
}

std::string HexBytes(const UCHAR* bytes, size_t count) {
  static const char kHex[] = "0123456789abcdef";
  std::string value;
  value.reserve(count * 2);
  for (size_t index = 0; index < count; ++index) {
    value.push_back(kHex[(bytes[index] >> 4) & 0x0f]);
    value.push_back(kHex[bytes[index] & 0x0f]);
  }
  return value;
}

bool ReadIdentity(HANDLE handle, Identity* identity) {
  FILE_ID_INFO info{};
  if (!GetFileInformationByHandleEx(handle, FileIdInfo, &info, sizeof(info))) return false;
  identity->volume_value = info.VolumeSerialNumber;
  identity->volume_serial = Hex64(info.VolumeSerialNumber);
  identity->file_id = HexBytes(info.FileId.Identifier, sizeof(info.FileId.Identifier));
  return true;
}

const char* DirectoryStatusError(NTSTATUS status) {
  if (status == kStatusObjectNameNotFound || status == kStatusObjectPathNotFound) {
    return "LIFETIME_LOCK_MISSING";
  }
  if (status == kStatusReparsePointEncountered) return "LIFETIME_LOCK_REPARSE";
  return "LIFETIME_LOCK_FAILED";
}

HANDLE OpenAbsoluteDirectory(const std::wstring& path, const char** code) {
  const HANDLE handle =
      CreateFileW(path.c_str(), kDirectoryDesiredAccess, kTraverseShare, nullptr, OPEN_EXISTING,
                  FILE_FLAG_BACKUP_SEMANTICS | FILE_FLAG_OPEN_REPARSE_POINT, nullptr);
  if (handle == INVALID_HANDLE_VALUE) {
    const DWORD error = GetLastError();
    *code = (error == ERROR_FILE_NOT_FOUND || error == ERROR_PATH_NOT_FOUND)
                ? "LIFETIME_LOCK_MISSING"
                : "LIFETIME_LOCK_FAILED";
    return INVALID_HANDLE_VALUE;
  }
  DWORD attributes = 0;
  if (!ReadAttributes(handle, &attributes)) {
    CloseHandle(handle);
    *code = "LIFETIME_LOCK_FAILED";
    return INVALID_HANDLE_VALUE;
  }
  if ((attributes & FILE_ATTRIBUTE_REPARSE_POINT) != 0) {
    CloseHandle(handle);
    *code = "LIFETIME_LOCK_REPARSE";
    return INVALID_HANDLE_VALUE;
  }
  if ((attributes & FILE_ATTRIBUTE_DIRECTORY) == 0) {
    CloseHandle(handle);
    *code = "LIFETIME_LOCK_FAILED";
    return INVALID_HANDLE_VALUE;
  }
  return handle;
}

HANDLE OpenRelativeDirectory(HANDLE parent, const std::wstring& name, NTSTATUS* status) {
  UNICODE_STRING unicode_name{};
  unicode_name.Buffer = const_cast<PWSTR>(name.data());
  unicode_name.Length = static_cast<USHORT>(name.size() * sizeof(wchar_t));
  unicode_name.MaximumLength = unicode_name.Length;
  OBJECT_ATTRIBUTES attributes{};
  InitializeObjectAttributes(&attributes, &unicode_name, OBJ_CASE_INSENSITIVE, parent, nullptr);
  IO_STATUS_BLOCK io_status{};
  HANDLE handle = INVALID_HANDLE_VALUE;
  *status = NtCreateFile(&handle, kDirectoryDesiredAccess, &attributes, &io_status, nullptr,
                         FILE_ATTRIBUTE_NORMAL, kTraverseShare, kFileOpen,
                         kFileDirectoryFile | kFileOpenReparsePoint | kFileSynchronousIoNonAlert,
                         nullptr, 0);
  if (*status < 0) return INVALID_HANDLE_VALUE;
  DWORD file_attributes = 0;
  if (!ReadAttributes(handle, &file_attributes)) {
    CloseHandle(handle);
    *status = static_cast<NTSTATUS>(0xC0000001L);
    return INVALID_HANDLE_VALUE;
  }
  if ((file_attributes & FILE_ATTRIBUTE_REPARSE_POINT) != 0) {
    CloseHandle(handle);
    *status = kStatusReparsePointEncountered;
    return INVALID_HANDLE_VALUE;
  }
  if ((file_attributes & FILE_ATTRIBUTE_DIRECTORY) == 0) {
    CloseHandle(handle);
    *status = static_cast<NTSTATUS>(0xC0000001L);
    return INVALID_HANDLE_VALUE;
  }
  return handle;
}

// Open every component relative to the previous verified directory. A junction
// or other reparse point is observed on the object itself and refused, so an
// ancestor cannot silently redirect the state binding.
HANDLE OpenVerifiedStateDirectory(const std::wstring& full_path, const char** code) {
  const std::wstring root = VolumeRoot(full_path);
  if (root.empty()) {
    *code = "LIFETIME_LOCK_UNSUPPORTED";
    return INVALID_HANDLE_VALUE;
  }
  if (GetDriveTypeW(root.c_str()) != DRIVE_FIXED) {
    *code = "LIFETIME_LOCK_UNSUPPORTED";
    return INVALID_HANDLE_VALUE;
  }
  wchar_t filesystem[MAX_PATH + 1] = {};
  if (!GetVolumeInformationW(root.c_str(), nullptr, 0, nullptr, nullptr, nullptr, filesystem,
                             MAX_PATH) ||
      _wcsicmp(filesystem, L"NTFS") != 0) {
    *code = "LIFETIME_LOCK_UNSUPPORTED";
    return INVALID_HANDLE_VALUE;
  }

  HANDLE current = OpenAbsoluteDirectory(root, code);
  if (current == INVALID_HANDLE_VALUE) return current;

  const std::wstring remainder = full_path.substr(root.size());
  size_t start = 0;
  while (start < remainder.size()) {
    const size_t separator = remainder.find_first_of(L"\\/", start);
    const std::wstring component =
        remainder.substr(start, separator == std::wstring::npos ? std::wstring::npos
                                                                : separator - start);
    start = separator == std::wstring::npos ? remainder.size() : separator + 1;
    if (component.empty() || component == L".") continue;
    if (component == L"..") {
      CloseHandle(current);
      *code = "LIFETIME_LOCK_REPARSE";
      return INVALID_HANDLE_VALUE;
    }
    NTSTATUS status = 0;
    HANDLE next = OpenRelativeDirectory(current, component, &status);
    CloseHandle(current);
    if (next == INVALID_HANDLE_VALUE) {
      *code = DirectoryStatusError(status);
      return INVALID_HANDLE_VALUE;
    }
    current = next;
  }
  return current;
}

HANDLE OpenLockRelative(HANDLE directory, const std::wstring& name, NTSTATUS* status) {
  UNICODE_STRING unicode_name{};
  unicode_name.Buffer = const_cast<PWSTR>(name.data());
  unicode_name.Length = static_cast<USHORT>(name.size() * sizeof(wchar_t));
  unicode_name.MaximumLength = unicode_name.Length;
  OBJECT_ATTRIBUTES attributes{};
  InitializeObjectAttributes(&attributes, &unicode_name, OBJ_CASE_INSENSITIVE, directory, nullptr);
  IO_STATUS_BLOCK io_status{};
  HANDLE handle = INVALID_HANDLE_VALUE;
  // Data-read access, share mode 0, FILE_OPEN and no inheritance attribute. A
  // reparse point is opened itself, then refused by attribute inspection.
  *status = NtCreateFile(&handle, kLockDesiredAccess, &attributes, &io_status, nullptr,
                         FILE_ATTRIBUTE_NORMAL, kShareNone, kFileOpen,
                         kFileNonDirectoryFile | kFileOpenReparsePoint |
                             kFileSynchronousIoNonAlert,
                         nullptr, 0);
  return handle;
}

const char* LockStatusError(NTSTATUS status) {
  if (status == kStatusSharingViolation) return "LIFETIME_LOCK_CONTENDED";
  if (status == kStatusObjectNameNotFound || status == kStatusObjectPathNotFound) {
    return "LIFETIME_LOCK_MISSING";
  }
  if (status == kStatusReparsePointEncountered) return "LIFETIME_LOCK_REPARSE";
  return "LIFETIME_LOCK_FAILED";
}

bool ReadGeneration(HANDLE lock, std::string* generation, const char** code) {
  char buffer[kGenerationMax + 2] = {};
  DWORD read = 0;
  if (!ReadFile(lock, buffer, sizeof(buffer), &read, nullptr)) {
    *code = "LIFETIME_LOCK_FAILED";
    return false;
  }
  if (read < 2 || read > kGenerationMax + 1 || buffer[read - 1] != '\n') {
    *code = "LIFETIME_LOCK_GENERATION_INVALID";
    return false;
  }
  const std::string value(buffer, read - 1);
  if (!ValidGeneration(value)) {
    *code = "LIFETIME_LOCK_GENERATION_INVALID";
    return false;
  }
  *generation = value;
  return true;
}

bool ReadExpectedGeneration(napi_env env, napi_value options, std::string* expected,
                            bool* present) {
  *present = false;
  napi_value expected_value;
  if (napi_get_named_property(env, options, "expected", &expected_value) != napi_ok) return true;
  napi_valuetype type;
  napi_typeof(env, expected_value, &type);
  if (type == napi_undefined || type == napi_null) return true;
  if (type != napi_object) return false;
  napi_value generation_value;
  if (napi_get_named_property(env, expected_value, "generation", &generation_value) != napi_ok) {
    return true;
  }
  napi_typeof(env, generation_value, &type);
  if (type == napi_undefined || type == napi_null) return true;
  if (type != napi_string) return false;
  std::string value;
  if (!GetUtf8(env, generation_value, &value)) return false;
  if (!ValidGeneration(value)) return false;
  *expected = value;
  *present = true;
  return true;
}

napi_value IdentityObject(napi_env env, const Identity& identity) {
  napi_value object;
  napi_value volume;
  napi_value file;
  napi_create_object(env, &object);
  napi_create_string_utf8(env, identity.volume_serial.c_str(), identity.volume_serial.size(),
                          &volume);
  napi_create_string_utf8(env, identity.file_id.c_str(), identity.file_id.size(), &file);
  napi_set_named_property(env, object, "volumeSerial", volume);
  napi_set_named_property(env, object, "fileId", file);
  return object;
}

napi_value OpenLifetimeLock(napi_env env, napi_callback_info info) {
  if (g_lock_handle != INVALID_HANDLE_VALUE) {
    Throw(env, "LIFETIME_LOCK_ALREADY_HELD",
          "this process already holds the stable lifetime lock; it is never duplicated");
    return nullptr;
  }

  size_t argc = 1;
  napi_value argv[1];
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr) != napi_ok || argc < 1) {
    Throw(env, "LIFETIME_LOCK_FAILED", "the lifetime lock options are required");
    return nullptr;
  }
  napi_valuetype options_type;
  napi_typeof(env, argv[0], &options_type);
  if (options_type != napi_object) {
    Throw(env, "LIFETIME_LOCK_FAILED", "the lifetime lock options must be an object");
    return nullptr;
  }

  napi_value state_dir_value;
  napi_value lock_file_value;
  if (napi_get_named_property(env, argv[0], "stateDir", &state_dir_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "lockFile", &lock_file_value) != napi_ok) {
    Throw(env, "LIFETIME_LOCK_FAILED", "stateDir and lockFile are required");
    return nullptr;
  }
  std::wstring state_dir_input;
  std::wstring lock_file_input;
  if (!GetWide(env, state_dir_value, &state_dir_input) ||
      !GetWide(env, lock_file_value, &lock_file_input)) {
    Throw(env, "LIFETIME_LOCK_FAILED", "stateDir and lockFile must be strings");
    return nullptr;
  }

  std::string expected_generation;
  bool has_expected_generation = false;
  if (!ReadExpectedGeneration(env, argv[0], &expected_generation, &has_expected_generation)) {
    Throw(env, "LIFETIME_LOCK_GENERATION_MISMATCH",
          "the expected lifetime lock generation is malformed");
    return nullptr;
  }

  const std::wstring state_dir = FullPath(state_dir_input);
  const std::wstring lock_file = FullPath(lock_file_input);
  if (state_dir.empty() || lock_file.empty() || _wcsicmp(ParentPath(lock_file).c_str(),
                                                          state_dir.c_str()) != 0) {
    Throw(env, "LIFETIME_LOCK_FAILED",
          "the stable lifetime lock must be a direct child of the trusted state directory");
    return nullptr;
  }
  const std::wstring lock_name = BaseName(lock_file);
  if (lock_name.empty() || lock_name.find_first_of(L"\\/") != std::wstring::npos) {
    Throw(env, "LIFETIME_LOCK_FAILED", "the stable lifetime lock name is invalid");
    return nullptr;
  }

  const char* code = "LIFETIME_LOCK_FAILED";
  HANDLE directory = OpenVerifiedStateDirectory(state_dir, &code);
  if (directory == INVALID_HANDLE_VALUE) {
    Throw(env, code, "the trusted state directory is not admitted for the lifetime lock");
    return nullptr;
  }

  Identity directory_identity;
  if (!ReadIdentity(directory, &directory_identity)) {
    CloseHandle(directory);
    Throw(env, "LIFETIME_LOCK_FAILED", "the state directory identity could not be read");
    return nullptr;
  }

  NTSTATUS lock_status = 0;
  HANDLE lock = OpenLockRelative(directory, lock_name, &lock_status);
  CloseHandle(directory);
  if (lock == INVALID_HANDLE_VALUE) {
    Throw(env, LockStatusError(lock_status),
          "the stable lifetime lock could not be opened without sharing");
    return nullptr;
  }

  DWORD lock_attributes = 0;
  if (!ReadAttributes(lock, &lock_attributes)) {
    CloseHandle(lock);
    Throw(env, "LIFETIME_LOCK_FAILED", "the stable lifetime lock attributes could not be read");
    return nullptr;
  }
  if ((lock_attributes & FILE_ATTRIBUTE_REPARSE_POINT) != 0) {
    CloseHandle(lock);
    Throw(env, "LIFETIME_LOCK_REPARSE", "the stable lifetime lock is a reparse point");
    return nullptr;
  }
  if ((lock_attributes & FILE_ATTRIBUTE_DIRECTORY) != 0) {
    CloseHandle(lock);
    Throw(env, "LIFETIME_LOCK_FAILED", "the stable lifetime lock is not a regular file");
    return nullptr;
  }

  Identity lock_identity;
  if (!ReadIdentity(lock, &lock_identity)) {
    CloseHandle(lock);
    Throw(env, "LIFETIME_LOCK_FAILED", "the stable lifetime lock identity could not be read");
    return nullptr;
  }
  if (lock_identity.volume_value != directory_identity.volume_value) {
    CloseHandle(lock);
    Throw(env, "LIFETIME_LOCK_IDENTITY_MISMATCH",
          "the stable lifetime lock is not on the verified state volume");
    return nullptr;
  }

  std::string generation;
  if (!ReadGeneration(lock, &generation, &code)) {
    CloseHandle(lock);
    Throw(env, code, "the stable lifetime lock generation could not be read");
    return nullptr;
  }
  if (has_expected_generation && generation != expected_generation) {
    CloseHandle(lock);
    Throw(env, "LIFETIME_LOCK_GENERATION_MISMATCH",
          "the stable lifetime lock generation does not match the persisted generation");
    return nullptr;
  }

  napi_value result;
  napi_value identity;
  napi_value handle_value;
  napi_value generation_value;
  if (napi_create_object(env, &result) != napi_ok ||
      napi_create_object(env, &identity) != napi_ok ||
      napi_create_uint32(env, 1, &handle_value) != napi_ok ||
      napi_create_string_utf8(env, generation.c_str(), generation.size(), &generation_value) !=
          napi_ok) {
    CloseHandle(lock);
    Throw(env, "LIFETIME_LOCK_FAILED", "the lifetime lock result could not be created");
    return nullptr;
  }
  napi_set_named_property(env, identity, "directory", IdentityObject(env, directory_identity));
  napi_set_named_property(env, identity, "lock", IdentityObject(env, lock_identity));
  napi_set_named_property(env, result, "handle", handle_value);
  napi_set_named_property(env, result, "identity", identity);
  napi_set_named_property(env, result, "generation", generation_value);

  // Root the handle after the result exists. No finalizer can close it.
  g_lock_handle = lock;
  return result;
}

napi_value CloseLifetimeLock(napi_env env, napi_callback_info) {
  bool closed = false;
  if (g_lock_handle != INVALID_HANDLE_VALUE) {
    if (!CloseHandle(g_lock_handle)) {
      Throw(env, "LIFETIME_LOCK_FAILED",
            "the stable lifetime lock handle could not be closed; exclusion remains held");
      return nullptr;
    }
    g_lock_handle = INVALID_HANDLE_VALUE;
    closed = true;
  }
  napi_value result;
  napi_get_boolean(env, closed, &result);
  return result;
}

}  // namespace

NAPI_MODULE_INIT() {
  napi_value open_function;
  napi_value close_function;
  napi_create_function(env, "openLifetimeLock", NAPI_AUTO_LENGTH, OpenLifetimeLock, nullptr,
                       &open_function);
  napi_create_function(env, "closeLifetimeLock", NAPI_AUTO_LENGTH, CloseLifetimeLock, nullptr,
                       &close_function);
  napi_set_named_property(env, exports, "openLifetimeLock", open_function);
  napi_set_named_property(env, exports, "closeLifetimeLock", close_function);
  return exports;
}
