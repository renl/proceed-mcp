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
// lock handle in this process outside garbage collection. The stable lock object
// has no unlink, delete, rename, duplicate or inherit path. The handle is closed
// only by the explicit close export, or by Windows at process termination.
//
// A second export replaces the separate ownership record. It re-opens the
// verified state directory, requires its identity to equal the retained
// enrollment identity, opens the target and staged successor relative to that
// directory handle, refuses redirected, multi-link or non-regular objects,
// compares the target bytes with the exact retained bytes at the commit
// boundary, and renames the staged successor over the target by name within that
// verified directory only. It then flushes the directory handle before reporting
// publication and re-verifies the published object identity. No pathname string
// is renamed, and a failure rejects the attempt instead of falling back. The
// directory flush is a publication attempt, not proof of persistence across a
// Windows restart. One observation export re-opens the same verified record and
// returns its native object identity (volume serial and 128-bit file ID) plus the
// exact bytes it read, so the commit can require that same object rather than only
// the same bytes.
//
// A third export prepares the exact broker child for one automatic attempt. The
// preparing call creates one unnamed, bounded, non-executable shared cell and
// publishes the already built effect-claim image (body before magic), then
// returns the parent's closeable cell plus an asynchronous `launch` function.
// The asynchronous launch starts the child detached with CreateProcessW on the
// Node-API thread pool, duplicates only the section handle and a
// SYNCHRONIZE-only parent process handle into that child, writes one bounded
// private bootstrap frame to the child's stdin, and resumes the child only when
// the shared cell is still open. A slow launch therefore never blocks the
// launching attempt's settlement, and a close or a late completion cannot admit
// an unclaimed child. No raw handle value travels in the command line or the
// environment, the lifetime-lock handle is never inherited or duplicated, and
// the parent never waits for launch I/O or child exit. Source only in this
// checkpoint: no build, load or native behavior is claimed here.
#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#endif

#include <node_api.h>
#include <windows.h>
#include <winternl.h>

#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstring>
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
// Renaming within a directory removes the old child name, and FlushFileBuffers on
// a directory handle requires write access. Both needs are part of the directory's
// ordinary write access that the operator already holds on its own state
// directory; this is not a permission query or repair.
constexpr ULONG kDirectoryWriteAccess = FILE_ADD_FILE | FILE_ADD_SUBDIRECTORY | FILE_DELETE_CHILD;
constexpr ULONG kLockDesiredAccess = FILE_READ_DATA | FILE_READ_ATTRIBUTES | SYNCHRONIZE;
constexpr ULONG kTraverseShare = FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE;
constexpr DWORD kGenerationMax = 128;
constexpr DWORD kPathMax = 32768;
constexpr DWORD kRecordMaxBytes = 4096;
constexpr ULONG kRecordDesiredAccess = FILE_READ_DATA | FILE_READ_ATTRIBUTES | SYNCHRONIZE;
constexpr ULONG kStageDesiredAccess = DELETE | FILE_READ_ATTRIBUTES | SYNCHRONIZE;
constexpr ULONG kRecordShareAll = FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE;
constexpr ULONG kFileRenameInformationExClass = 65;
constexpr ULONG kRenameReplaceIfExists = 0x00000001;

constexpr NTSTATUS kStatusSharingViolation = static_cast<NTSTATUS>(0xC0000043L);
constexpr NTSTATUS kStatusObjectNameNotFound = static_cast<NTSTATUS>(0xC0000034L);
constexpr NTSTATUS kStatusObjectPathNotFound = static_cast<NTSTATUS>(0xC000003AL);
constexpr NTSTATUS kStatusObjectNameCollision = static_cast<NTSTATUS>(0xC0000035L);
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

// Same reason as NtCreateFile: declared here instead of relying on winternl.h.
// Link ntdll.lib when building the prebuilt.
extern "C" NTSYSAPI NTSTATUS NTAPI NtSetInformationFile(
    HANDLE FileHandle,
    PIO_STATUS_BLOCK IoStatusBlock,
    PVOID FileInformation,
    ULONG Length,
    ULONG FileInformationClass);

// Mirrors the documented FILE_RENAME_INFO layout: the flags union, the optional
// root directory handle, the byte length of the relative name and that name.
struct RenameExInformation {
  ULONG Flags;
  HANDLE RootDirectory;
  ULONG FileNameLength;
  WCHAR FileName[1];
};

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

HANDLE OpenRelativeDirectory(HANDLE parent, const std::wstring& name, ULONG desired_access,
                              NTSTATUS* status) {
  UNICODE_STRING unicode_name{};
  unicode_name.Buffer = const_cast<PWSTR>(name.data());
  unicode_name.Length = static_cast<USHORT>(name.size() * sizeof(wchar_t));
  unicode_name.MaximumLength = unicode_name.Length;
  OBJECT_ATTRIBUTES attributes{};
  InitializeObjectAttributes(&attributes, &unicode_name, OBJ_CASE_INSENSITIVE, parent, nullptr);
  IO_STATUS_BLOCK io_status{};
  HANDLE handle = INVALID_HANDLE_VALUE;
  *status = NtCreateFile(&handle, desired_access, &attributes, &io_status, nullptr,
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
// ancestor cannot silently redirect the state binding. Ancestors are opened with
// traversal access only; the final directory may additionally request the
// ordinary write access that a rename and a directory flush need.
HANDLE OpenVerifiedStateDirectoryWithAccess(const std::wstring& full_path, ULONG final_access,
                                            const char** code) {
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

  std::vector<std::wstring> components;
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
      *code = "LIFETIME_LOCK_REPARSE";
      return INVALID_HANDLE_VALUE;
    }
    components.push_back(component);
  }
  // A volume root cannot be the state directory for a write-capable replacement.
  if (components.empty() && final_access != kDirectoryDesiredAccess) {
    *code = "LIFETIME_LOCK_UNSUPPORTED";
    return INVALID_HANDLE_VALUE;
  }

  HANDLE current = OpenAbsoluteDirectory(root, code);
  if (current == INVALID_HANDLE_VALUE) return current;
  for (size_t index = 0; index < components.size(); ++index) {
    const ULONG access = index + 1 == components.size() ? final_access : kDirectoryDesiredAccess;
    NTSTATUS status = 0;
    HANDLE next = OpenRelativeDirectory(current, components[index], access, &status);
    CloseHandle(current);
    if (next == INVALID_HANDLE_VALUE) {
      *code = DirectoryStatusError(status);
      return INVALID_HANDLE_VALUE;
    }
    current = next;
  }
  return current;
}

HANDLE OpenVerifiedStateDirectory(const std::wstring& full_path, const char** code) {
  return OpenVerifiedStateDirectoryWithAccess(full_path, kDirectoryDesiredAccess, code);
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

// ---------------------------------------------------------------------------
// Bound ownership-record replacement (design "Normal MCP startup and recovery"
// steps 3-4). The state directory is re-opened through the same verified,
// reparse-refusing walk as the lifetime lock, and its identity must equal the
// retained enrollment identity before any record object is touched. The target
// and the staged successor are opened by name relative to that directory handle,
// so no absolute pathname selects the object that is renamed.
// ---------------------------------------------------------------------------

bool ValidComponentName(const std::wstring& name) {
  if (name.empty() || name.size() > 255) return false;
  if (name == L"." || name == L"..") return false;
  return name.find_first_of(L"\\/:") == std::wstring::npos;
}

const char* RecordDirectoryError(const char* lock_code) {
  if (lock_code == nullptr) return "OWNERSHIP_REPLACE_FAILED";
  if (std::strcmp(lock_code, "LIFETIME_LOCK_MISSING") == 0) return "OWNERSHIP_REPLACE_MISSING";
  if (std::strcmp(lock_code, "LIFETIME_LOCK_REPARSE") == 0) return "OWNERSHIP_REPLACE_REPARSE";
  if (std::strcmp(lock_code, "LIFETIME_LOCK_UNSUPPORTED") == 0) {
    return "OWNERSHIP_REPLACE_UNSUPPORTED";
  }
  return "OWNERSHIP_REPLACE_FAILED";
}

HANDLE OpenRecordRelative(HANDLE directory, const std::wstring& name, ULONG desired_access,
                          NTSTATUS* status) {
  UNICODE_STRING unicode_name{};
  unicode_name.Buffer = const_cast<PWSTR>(name.data());
  unicode_name.Length = static_cast<USHORT>(name.size() * sizeof(wchar_t));
  unicode_name.MaximumLength = unicode_name.Length;
  OBJECT_ATTRIBUTES attributes{};
  InitializeObjectAttributes(&attributes, &unicode_name, OBJ_CASE_INSENSITIVE, directory, nullptr);
  IO_STATUS_BLOCK io_status{};
  HANDLE handle = INVALID_HANDLE_VALUE;
  *status = NtCreateFile(&handle, desired_access, &attributes, &io_status, nullptr,
                         FILE_ATTRIBUTE_NORMAL, kRecordShareAll, kFileOpen,
                         kFileNonDirectoryFile | kFileOpenReparsePoint | kFileSynchronousIoNonAlert,
                         nullptr, 0);
  return handle;
}

const char* RecordStatusError(NTSTATUS status) {
  if (status == kStatusObjectNameNotFound || status == kStatusObjectPathNotFound) {
    return "OWNERSHIP_REPLACE_MISSING";
  }
  if (status == kStatusReparsePointEncountered) return "OWNERSHIP_REPLACE_REPARSE";
  if (status == kStatusSharingViolation) return "OWNERSHIP_REPLACE_CONTENDED";
  return "OWNERSHIP_REPLACE_FAILED";
}

bool VerifyRecordObject(HANDLE handle, ULONGLONG* size, const char** code) {
  DWORD attributes = 0;
  if (!ReadAttributes(handle, &attributes)) {
    *code = "OWNERSHIP_REPLACE_FAILED";
    return false;
  }
  if ((attributes & FILE_ATTRIBUTE_REPARSE_POINT) != 0) {
    *code = "OWNERSHIP_REPLACE_REPARSE";
    return false;
  }
  if ((attributes & FILE_ATTRIBUTE_DIRECTORY) != 0) {
    *code = "OWNERSHIP_REPLACE_FAILED";
    return false;
  }
  FILE_STANDARD_INFO standard{};
  if (!GetFileInformationByHandleEx(handle, FileStandardInfo, &standard, sizeof(standard))) {
    *code = "OWNERSHIP_REPLACE_FAILED";
    return false;
  }
  if (standard.Directory || standard.NumberOfLinks != 1) {
    *code = "OWNERSHIP_REPLACE_FAILED";
    return false;
  }
  *size = static_cast<ULONGLONG>(standard.EndOfFile.QuadPart);
  return true;
}

bool ReadRecordBytes(HANDLE handle, std::string* bytes, const char** code) {
  char buffer[kRecordMaxBytes + 1] = {};
  DWORD read = 0;
  if (!ReadFile(handle, buffer, sizeof(buffer), &read, nullptr)) {
    *code = "OWNERSHIP_REPLACE_FAILED";
    return false;
  }
  if (read > kRecordMaxBytes) {
    *code = "OWNERSHIP_REPLACE_CHANGED";
    return false;
  }
  bytes->assign(buffer, read);
  return true;
}

bool SameIdentity(const Identity& identity, const std::string& volume, const std::string& file) {
  return identity.volume_serial == volume && identity.file_id == file;
}

bool HexPattern(const std::string& value, size_t expected) {
  if (value.size() != expected) return false;
  for (const char candidate : value) {
    if (!((candidate >= '0' && candidate <= '9') || (candidate >= 'a' && candidate <= 'f'))) {
      return false;
    }
  }
  return true;
}

bool GetExpectedIdentity(napi_env env, napi_value options, const char* name, std::string* volume,
                         std::string* file) {
  napi_value object;
  if (napi_get_named_property(env, options, name, &object) != napi_ok) return false;
  napi_valuetype type;
  napi_typeof(env, object, &type);
  if (type != napi_object) return false;
  napi_value volume_value;
  napi_value file_value;
  if (napi_get_named_property(env, object, "volumeSerial", &volume_value) != napi_ok ||
      napi_get_named_property(env, object, "fileId", &file_value) != napi_ok) {
    return false;
  }
  if (!GetUtf8(env, volume_value, volume) || !GetUtf8(env, file_value, file)) return false;
  return HexPattern(*volume, 16) && HexPattern(*file, 32);
}

bool GetBufferBytes(napi_env env, napi_value value, std::string* bytes) {
  bool is_buffer = false;
  if (napi_is_buffer(env, value, &is_buffer) != napi_ok || !is_buffer) return false;
  void* data = nullptr;
  size_t length = 0;
  if (napi_get_buffer_info(env, value, &data, &length) != napi_ok) return false;
  bytes->assign(static_cast<const char*>(data), length);
  return true;
}

void CloseAll(HANDLE directory, HANDLE target, HANDLE staged) {
  if (target != INVALID_HANDLE_VALUE) CloseHandle(target);
  if (staged != INVALID_HANDLE_VALUE) CloseHandle(staged);
  if (directory != INVALID_HANDLE_VALUE) CloseHandle(directory);
}

napi_value ReplaceOwnershipRecord(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr) != napi_ok || argc < 1) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the ownership replacement request is required");
    return nullptr;
  }
  napi_valuetype options_type;
  napi_typeof(env, argv[0], &options_type);
  if (options_type != napi_object) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the ownership replacement request must be an object");
    return nullptr;
  }

  napi_value state_dir_value;
  napi_value target_value;
  napi_value staged_value;
  napi_value expected_value;
  if (napi_get_named_property(env, argv[0], "stateDir", &state_dir_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "targetName", &target_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "stagedName", &staged_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "expectedTarget", &expected_value) != napi_ok) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED",
          "stateDir, targetName, stagedName and expectedTarget are required");
    return nullptr;
  }
  std::wstring state_dir_input;
  std::wstring target_name;
  std::wstring staged_name;
  if (!GetWide(env, state_dir_value, &state_dir_input) ||
      !GetWide(env, target_value, &target_name) || !GetWide(env, staged_value, &staged_name)) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the state directory and record names must be strings");
    return nullptr;
  }
  if (!ValidComponentName(target_name) || !ValidComponentName(staged_name) ||
      target_name == staged_name) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED",
          "the ownership record names must be distinct single path components");
    return nullptr;
  }

  std::string expected_volume;
  std::string expected_file;
  if (!GetExpectedIdentity(env, argv[0], "expectedDirectory", &expected_volume, &expected_file)) {
    Throw(env, "OWNERSHIP_REPLACE_IDENTITY_MISMATCH",
          "the expected state directory identity is malformed");
    return nullptr;
  }
  // Row 16.3: the commit requires the identity of the exact record object the
  // attempt observed before staging, not only its bytes. A same-byte replacement of
  // that object is refused even though the content comparison passes.
  std::string expected_target_volume;
  std::string expected_target_file;
  if (!GetExpectedIdentity(env, argv[0], "expectedTargetIdentity", &expected_target_volume,
                           &expected_target_file)) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED",
          "expectedTargetIdentity must be the observed record object identity");
    return nullptr;
  }
  std::string expected_bytes;
  if (!GetBufferBytes(env, expected_value, &expected_bytes) || expected_bytes.empty() ||
      expected_bytes.size() > kRecordMaxBytes) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "expectedTarget must be the exact retained record bytes");
    return nullptr;
  }

  const std::wstring state_dir = FullPath(state_dir_input);
  if (state_dir.empty()) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the state directory path is invalid");
    return nullptr;
  }
  const char* code = "OWNERSHIP_REPLACE_FAILED";
  HANDLE directory = OpenVerifiedStateDirectoryWithAccess(
      state_dir, kDirectoryDesiredAccess | kDirectoryWriteAccess, &code);
  if (directory == INVALID_HANDLE_VALUE) {
    Throw(env, RecordDirectoryError(code),
          "the trusted state directory is not admitted for the ownership replacement");
    return nullptr;
  }
  Identity directory_identity;
  if (!ReadIdentity(directory, &directory_identity)) {
    CloseAll(directory, INVALID_HANDLE_VALUE, INVALID_HANDLE_VALUE);
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the state directory identity could not be read");
    return nullptr;
  }
  if (!SameIdentity(directory_identity, expected_volume, expected_file)) {
    CloseAll(directory, INVALID_HANDLE_VALUE, INVALID_HANDLE_VALUE);
    Throw(env, "OWNERSHIP_REPLACE_IDENTITY_MISMATCH",
          "the state directory does not match the retained enrollment identity");
    return nullptr;
  }

  NTSTATUS status = 0;
  HANDLE target = OpenRecordRelative(directory, target_name, kRecordDesiredAccess, &status);
  if (target == INVALID_HANDLE_VALUE) {
    CloseAll(directory, INVALID_HANDLE_VALUE, INVALID_HANDLE_VALUE);
    Throw(env, RecordStatusError(status),
          "the retained ownership record could not be opened relative to the verified directory");
    return nullptr;
  }

  // The commit boundary re-reads the target through the verified directory
  // handle and requires the exact retained bytes. A changed or absent record is
  // refused and never overwritten.
  Identity target_identity;
  std::string target_bytes;
  ULONGLONG target_size = 0;
  if (!VerifyRecordObject(target, &target_size, &code) || !ReadIdentity(target, &target_identity) ||
      target_size > kRecordMaxBytes || !ReadRecordBytes(target, &target_bytes, &code)) {
    CloseAll(directory, target, INVALID_HANDLE_VALUE);
    Throw(env, code, "the retained ownership record is not an ordinary single-link record");
    return nullptr;
  }
  if (target_bytes != expected_bytes) {
    CloseAll(directory, target, INVALID_HANDLE_VALUE);
    Throw(env, "OWNERSHIP_REPLACE_CHANGED",
          "the retained ownership record changed at the commit boundary");
    return nullptr;
  }
  // The exact bytes can survive a swap to a different physical object. Compare the
  // observed object identity as well, so only the verified record is replaced.
  if (!SameIdentity(target_identity, expected_target_volume, expected_target_file)) {
    CloseAll(directory, target, INVALID_HANDLE_VALUE);
    Throw(env, "OWNERSHIP_REPLACE_TARGET_IDENTITY_MISMATCH",
          "the retained ownership record object changed at the commit boundary");
    return nullptr;
  }

  HANDLE staged = OpenRecordRelative(directory, staged_name, kStageDesiredAccess, &status);
  if (staged == INVALID_HANDLE_VALUE) {
    // A missing staging sibling is this attempt's own failure, not a contended
    // retained record, so it is never reported as an ownership conflict.
    const char* staged_code =
        (status == kStatusObjectNameNotFound || status == kStatusObjectPathNotFound ||
         status == kStatusSharingViolation)
            ? "OWNERSHIP_REPLACE_FAILED"
            : RecordStatusError(status);
    CloseAll(directory, target, INVALID_HANDLE_VALUE);
    Throw(env, staged_code,
          "the staged ownership successor could not be opened relative to the verified directory");
    return nullptr;
  }
  Identity staged_identity;
  ULONGLONG staged_size = 0;
  if (!VerifyRecordObject(staged, &staged_size, &code) || !ReadIdentity(staged, &staged_identity)) {
    CloseAll(directory, target, staged);
    Throw(env, code, "the staged ownership successor is not an ordinary single-link record");
    return nullptr;
  }
  if (staged_size == 0 || staged_size > kRecordMaxBytes) {
    CloseAll(directory, target, staged);
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the staged ownership successor has an invalid size");
    return nullptr;
  }
  if (SameIdentity(staged_identity, target_identity.volume_serial, target_identity.file_id)) {
    CloseAll(directory, target, staged);
    Throw(env, "OWNERSHIP_REPLACE_FAILED",
          "the staged ownership successor is the retained record object");
    return nullptr;
  }

  // One rename whose parent is the verified directory handle. Replace-if-exists
  // permits the target name to be replaced; it does not by itself prove the prior
  // object, so the exact prior bytes were compared above.
  const size_t name_bytes = target_name.size() * sizeof(wchar_t);
  const size_t header = offsetof(RenameExInformation, FileName);
  std::vector<unsigned char> rename_buffer(header + name_bytes);
  auto* rename_info = reinterpret_cast<RenameExInformation*>(rename_buffer.data());
  rename_info->Flags = kRenameReplaceIfExists;
  rename_info->RootDirectory = directory;
  rename_info->FileNameLength = static_cast<ULONG>(name_bytes);
  std::memcpy(rename_info->FileName, target_name.data(), name_bytes);
  IO_STATUS_BLOCK rename_status_block{};
  const NTSTATUS rename_status =
      NtSetInformationFile(staged, &rename_status_block, rename_buffer.data(),
                           static_cast<ULONG>(rename_buffer.size()), kFileRenameInformationExClass);
  if (rename_status < 0) {
    const char* rename_code =
        (rename_status == kStatusSharingViolation || rename_status == kStatusObjectNameCollision)
            ? "OWNERSHIP_REPLACE_CONTENDED"
            : "OWNERSHIP_REPLACE_FAILED";
    CloseAll(directory, target, staged);
    Throw(env, rename_code, "the bound ownership replacement was refused");
    return nullptr;
  }

  // The directory entry is published only after the directory handle itself is
  // flushed. This is an attempted durable publication; it is not proof that the
  // entry survives a Windows restart.
  if (!FlushFileBuffers(directory)) {
    CloseAll(directory, target, staged);
    Throw(env, "OWNERSHIP_REPLACE_UNPUBLISHED",
          "the ownership replacement could not be durably published");
    return nullptr;
  }

  HANDLE published_handle =
      OpenRecordRelative(directory, target_name, kRecordDesiredAccess, &status);
  if (published_handle == INVALID_HANDLE_VALUE) {
    CloseAll(directory, target, staged);
    Throw(env, "OWNERSHIP_REPLACE_UNPUBLISHED",
          "the published ownership record could not be re-opened");
    return nullptr;
  }
  Identity published_identity;
  ULONGLONG published_size = 0;
  const bool published_matches =
      VerifyRecordObject(published_handle, &published_size, &code) &&
      ReadIdentity(published_handle, &published_identity) &&
      SameIdentity(published_identity, staged_identity.volume_serial, staged_identity.file_id);
  CloseHandle(published_handle);
  if (!published_matches) {
    CloseAll(directory, target, staged);
    Throw(env, "OWNERSHIP_REPLACE_UNPUBLISHED",
          "the published ownership record is not the staged successor");
    return nullptr;
  }

  napi_value result;
  napi_value identity_value;
  napi_value volume_value;
  napi_value file_value;
  napi_value published_value;
  if (napi_create_object(env, &result) != napi_ok ||
      napi_create_object(env, &identity_value) != napi_ok ||
      napi_create_string_utf8(env, staged_identity.volume_serial.c_str(),
                              staged_identity.volume_serial.size(), &volume_value) != napi_ok ||
      napi_create_string_utf8(env, staged_identity.file_id.c_str(), staged_identity.file_id.size(),
                              &file_value) != napi_ok ||
      napi_get_boolean(env, true, &published_value) != napi_ok) {
    CloseAll(directory, target, staged);
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the replacement result could not be created");
    return nullptr;
  }
  napi_set_named_property(env, identity_value, "volumeSerial", volume_value);
  napi_set_named_property(env, identity_value, "fileId", file_value);
  napi_set_named_property(env, result, "identity", identity_value);
  napi_set_named_property(env, result, "published", published_value);
  CloseAll(directory, target, staged);
  return result;
}

// Row 16.3: observe the exact retained record object before staging. The
// observation re-opens the verified state directory, requires its retained
// identity, opens the target by one name relative to that handle, and returns both
// the native object identity and the bytes it read. The recovery attempt binds
// this identity into the commit request so a later same-byte swap of the observed
// object is refused.
napi_value ObserveOwnershipRecord(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr) != napi_ok || argc < 1) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the ownership observation request is required");
    return nullptr;
  }
  napi_valuetype options_type;
  napi_typeof(env, argv[0], &options_type);
  if (options_type != napi_object) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the ownership observation request must be an object");
    return nullptr;
  }
  napi_value state_dir_value;
  napi_value target_value;
  if (napi_get_named_property(env, argv[0], "stateDir", &state_dir_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "targetName", &target_value) != napi_ok) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "stateDir and targetName are required");
    return nullptr;
  }
  std::wstring state_dir_input;
  std::wstring target_name;
  if (!GetWide(env, state_dir_value, &state_dir_input) ||
      !GetWide(env, target_value, &target_name)) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the state directory and record name must be strings");
    return nullptr;
  }
  if (!ValidComponentName(target_name)) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED",
          "the ownership record name must be a single path component");
    return nullptr;
  }
  std::string expected_volume;
  std::string expected_file;
  if (!GetExpectedIdentity(env, argv[0], "expectedDirectory", &expected_volume, &expected_file)) {
    Throw(env, "OWNERSHIP_REPLACE_IDENTITY_MISMATCH",
          "the expected state directory identity is malformed");
    return nullptr;
  }
  const std::wstring state_dir = FullPath(state_dir_input);
  if (state_dir.empty()) {
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the state directory path is invalid");
    return nullptr;
  }
  const char* code = "OWNERSHIP_REPLACE_FAILED";
  HANDLE directory = OpenVerifiedStateDirectory(state_dir, &code);
  if (directory == INVALID_HANDLE_VALUE) {
    Throw(env, RecordDirectoryError(code),
          "the trusted state directory is not admitted for the ownership observation");
    return nullptr;
  }
  Identity directory_identity;
  if (!ReadIdentity(directory, &directory_identity)) {
    CloseHandle(directory);
    Throw(env, "OWNERSHIP_REPLACE_FAILED", "the state directory identity could not be read");
    return nullptr;
  }
  if (!SameIdentity(directory_identity, expected_volume, expected_file)) {
    CloseHandle(directory);
    Throw(env, "OWNERSHIP_REPLACE_IDENTITY_MISMATCH",
          "the state directory does not match the retained enrollment identity");
    return nullptr;
  }
  NTSTATUS status = 0;
  HANDLE target = OpenRecordRelative(directory, target_name, kRecordDesiredAccess, &status);
  if (target == INVALID_HANDLE_VALUE) {
    CloseHandle(directory);
    Throw(env, RecordStatusError(status),
          "the retained ownership record could not be opened relative to the verified directory");
    return nullptr;
  }
  Identity target_identity;
  std::string target_bytes;
  ULONGLONG target_size = 0;
  if (!VerifyRecordObject(target, &target_size, &code) || !ReadIdentity(target, &target_identity) ||
      target_size > kRecordMaxBytes || !ReadRecordBytes(target, &target_bytes, &code)) {
    CloseAll(directory, target, INVALID_HANDLE_VALUE);
    Throw(env, code, "the retained ownership record is not an ordinary single-link record");
    return nullptr;
  }
  napi_value result;
  napi_value bytes_value;
  if (napi_create_object(env, &result) != napi_ok ||
      napi_create_buffer_copy(env, target_bytes.size(), target_bytes.data(), nullptr,
                              &bytes_value) != napi_ok) {
    CloseAll(directory, target, INVALID_HANDLE_VALUE);
    Throw(env, "OWNERSHIP_REPLACE_FAILED",
          "the ownership observation result could not be created");
    return nullptr;
  }
  napi_set_named_property(env, result, "identity", IdentityObject(env, target_identity));
  napi_set_named_property(env, result, "bytes", bytes_value);
  CloseAll(directory, target, INVALID_HANDLE_VALUE);
  return result;
}

// ---------------------------------------------------------------------------
// Exact-child native launch and shared-cell transfer (rows 8.2 and 8.3).
//
// One unnamed section of exactly 64 bytes is created with PAGE_READWRITE only, so
// the cell is never executable. The preparing call already built the complete 8.1
// claim image; this export publishes it body-before-magic into the fresh section
// and returns the parent's closeable cell before any child exists. The exact child
// is created later by the asynchronous launch: it is started suspended, receives
// only the section handle and a SYNCHRONIZE-only parent process handle through
// DuplicateHandle, and reads one bounded bootstrap frame from stdin. Nothing is
// written to the command line or the environment, no other handle is inheritable,
// and the parent closes its process and thread handles without waiting. The
// CreateProcessW and bootstrap transfer run on the Node-API thread pool so a slow
// launch cannot hold the launching attempt's settlement boundary.
// ---------------------------------------------------------------------------

constexpr DWORD kCellBytes = 64;
constexpr DWORD kCellMagic = 0x31435250;  // 'PRC1', matches src/broker/effect-claim.js
constexpr DWORD kCellVersion = 1;
constexpr size_t kCellControlOffset = 0;
constexpr size_t kCellMagicOffset = 4;
constexpr size_t kCellVersionOffset = 8;
constexpr size_t kCellAttemptOffset = 16;
constexpr size_t kCellAttemptBytes = 16;
constexpr size_t kMaxChildArguments = 64;
constexpr size_t kMaxChildArgumentChars = 4096;
constexpr size_t kMaxChildCommandLineChars = 32767;
constexpr size_t kMaxChildEnvironmentKeys = 512;
constexpr size_t kMaxChildEnvironmentChars = 32768;
constexpr DWORD kFrameMagic = 0x46425850;  // 'PXBF' in little-endian order
constexpr WORD kFrameVersion = 1;
constexpr DWORD kFrameBytes = 48;

#pragma pack(push, 1)
// body-before-magic publication and the child-local handles the private frame
// carries. Only these two handles are transferred into the child.
struct BootstrapFrame {
  uint32_t magic;
  uint16_t version;
  uint16_t reserved;
  uint32_t byte_length;
  uint32_t reserved2;
  uint64_t section_handle;
  uint64_t parent_handle;
  uint8_t attempt[kCellAttemptBytes];
};
#pragma pack(pop)
static_assert(sizeof(BootstrapFrame) == kFrameBytes, "the bootstrap frame is bounded to 48 bytes");
static_assert(offsetof(BootstrapFrame, section_handle) == 16, "the section handle follows the header");
static_assert(offsetof(BootstrapFrame, parent_handle) == 24, "the parent handle follows the section");
static_assert(offsetof(BootstrapFrame, attempt) == 32, "the attempt identity ends the frame");

bool IsWindowsAbsolutePath(const std::wstring& path) {
  if (path.size() >= 3) {
    const wchar_t drive = path[0];
    const bool letter = (drive >= L'A' && drive <= L'Z') || (drive >= L'a' && drive <= L'z');
    if (letter && path[1] == L':' && (path[2] == L'\\' || path[2] == L'/')) return true;
  }
  return path.size() >= 2 && path[0] == L'\\' && path[1] == L'\\';
}

bool ValidArgument(const std::wstring& argument) {
  if (argument.size() > kMaxChildArgumentChars) return false;
  return argument.find(L'\0') == std::wstring::npos;
}

// MSVCRT command-line quoting: a backslash is literal unless it precedes a quote,
// where it must be doubled. The child parses its own arguments; no value is added
// that the caller did not supply.
void QuoteArgument(const std::wstring& argument, std::wstring* out) {
  out->push_back(L'"');
  size_t backslashes = 0;
  for (const wchar_t candidate : argument) {
    if (candidate == L'\\') {
      ++backslashes;
      continue;
    }
    if (candidate == L'"') {
      out->append(backslashes * 2 + 1, L'\\');
      out->push_back(L'"');
      backslashes = 0;
      continue;
    }
    out->append(backslashes, L'\\');
    backslashes = 0;
    out->push_back(candidate);
  }
  out->append(backslashes * 2, L'\\');
  out->push_back(L'"');
}

bool ReadChildArguments(napi_env env, napi_value value, std::vector<std::wstring>* out) {
  bool is_array = false;
  if (napi_is_array(env, value, &is_array) != napi_ok || !is_array) return false;
  uint32_t length = 0;
  if (napi_get_array_length(env, value, &length) != napi_ok || length > kMaxChildArguments) {
    return false;
  }
  for (uint32_t index = 0; index < length; ++index) {
    napi_value item;
    if (napi_get_element(env, value, index, &item) != napi_ok) return false;
    napi_valuetype type;
    if (napi_typeof(env, item, &type) != napi_ok || type != napi_string) return false;
    std::wstring argument;
    if (!GetWide(env, item, &argument) || !ValidArgument(argument)) return false;
    out->push_back(argument);
  }
  return true;
}

int HexDigit(char value) {
  if (value >= '0' && value <= '9') return value - '0';
  if (value >= 'a' && value <= 'f') return value - 'a' + 10;
  if (value >= 'A' && value <= 'F') return value - 'A' + 10;
  return -1;
}

bool AttemptBytes(const std::string& attempt, unsigned char* out) {
  if (attempt.size() != kCellAttemptBytes * 2) return false;
  for (size_t index = 0; index < kCellAttemptBytes; ++index) {
    const int high = HexDigit(attempt[index * 2]);
    const int low = HexDigit(attempt[index * 2 + 1]);
    if (high < 0 || low < 0) return false;
    out[index] = static_cast<unsigned char>((high << 4) | low);
  }
  return true;
}

// Build one bounded wide environment block from the selected child environment.
// The parent already removed inherited tokens and re-added only the selected
// source; this function treats every value as opaque and never classifies or
// records it. The block is double-NUL terminated as CreateProcessW requires.
bool ReadEnvironmentBlock(napi_env env, napi_value value, std::wstring* out) {
  napi_valuetype type;
  if (napi_typeof(env, value, &type) != napi_ok || type != napi_object) return false;
  napi_value keys;
  if (napi_get_property_names(env, value, &keys) != napi_ok) return false;
  uint32_t length = 0;
  if (napi_get_array_length(env, keys, &length) != napi_ok || length > kMaxChildEnvironmentKeys) {
    return false;
  }
  size_t total = 0;
  for (uint32_t index = 0; index < length; ++index) {
    napi_value key_value;
    napi_value item_value;
    if (napi_get_element(env, keys, index, &key_value) != napi_ok) return false;
    napi_valuetype key_type;
    if (napi_typeof(env, key_value, &key_type) != napi_ok || key_type != napi_string) return false;
    std::wstring key;
    if (!GetWide(env, key_value, &key) || key.empty() ||
        key.find(L'\0') != std::wstring::npos || key.find(L'=') != std::wstring::npos) {
      return false;
    }
    if (napi_get_property(env, value, key_value, &item_value) != napi_ok) return false;
    napi_valuetype item_type;
    if (napi_typeof(env, item_value, &item_type) != napi_ok || item_type != napi_string) {
      return false;
    }
    std::wstring item;
    if (!GetWide(env, item_value, &item) || item.find(L'\0') != std::wstring::npos) return false;
    total += key.size() + item.size() + 2;
    if (total > kMaxChildEnvironmentChars) return false;
    out->append(key);
    out->push_back(L'=');
    out->append(item);
    out->push_back(L'\0');
  }
  out->push_back(L'\0');
  return true;
}

struct LaunchResources {
  HANDLE section = nullptr;
  void* view = nullptr;
  HANDLE stdin_read = nullptr;
  HANDLE stdin_write = nullptr;
  HANDLE null_output = nullptr;
  HANDLE child = nullptr;
  HANDLE thread = nullptr;
  bool child_started = false;
  bool child_resumed = false;
  bool view_handed_off = false;

  ~LaunchResources() {
    if (view != nullptr && !view_handed_off) UnmapViewOfFile(view);
    if (section != nullptr) CloseHandle(section);
    if (stdin_read != nullptr) CloseHandle(stdin_read);
    if (stdin_write != nullptr) CloseHandle(stdin_write);
    if (null_output != nullptr) CloseHandle(null_output);
    if (child != nullptr) {
      // A failure after creation but before the child is resumed must not leave a
      // suspended orphan. Only this attempt's exact child is terminated, and only
      // before it can act.
      if (child_started && !child_resumed) TerminateProcess(child, 1);
      CloseHandle(child);
    }
    if (thread != nullptr) CloseHandle(thread);
  }
};

// One prepare-and-launch ticket. Preparation creates the section and the parent
// mapping synchronously, so the launching attempt owns a closeable claim before
// any blocking process work is scheduled. The asynchronous `launch` function
// performs CreateProcessW, the handle transfer and the bootstrap frame write on
// the Node-API thread pool, then resumes the child only if the shared cell is
// still open. A late completion after the parent closed the cell cannot resume
// an unadmitted child or hand back an admitted receipt.
struct LaunchJob {
  napi_env env = nullptr;
  napi_async_work work = nullptr;
  napi_deferred deferred = nullptr;
  std::wstring command;
  std::wstring command_line;
  std::wstring environment_block;
  std::wstring cwd;
  std::string attempt;
  unsigned char attempt_bytes[kCellAttemptBytes] = {};
  HANDLE section = nullptr;
  unsigned char* view = nullptr;
  bool launched = false;
  bool completed = false;
  bool released = false;
  DWORD pid = 0;
  DWORD failure = 0;
  const char* failure_message = nullptr;

  void ReleaseView() {
    if (view != nullptr) {
      UnmapViewOfFile(view);
      view = nullptr;
    }
    if (section != nullptr) {
      CloseHandle(section);
      section = nullptr;
    }
  }

  ~LaunchJob() { ReleaseView(); }
};

// Explicit per-attempt release frees the mapping only when no worker still owns
// the section handle or the mapped control word. A pending launch defers the
// unmap until its completion.
void ReleaseLaunchView(LaunchJob* job) {
  if (job == nullptr) return;
  job->released = true;
  if (job->launched && !job->completed) return;
  job->ReleaseView();
}

void CleanupLaunchJob(void* data) {
  delete static_cast<LaunchJob*>(data);
}

// Operations follow the 8.1 adapter convention: the first argument is the cell
// handle and is ignored; the offset follows. The ticket pointer is the callback
// data, so an unbound call through the copied function reference stays valid.
bool CellOffset(napi_env env, napi_value value, uint32_t* offset) {
  if (napi_get_value_uint32(env, value, offset) != napi_ok) return false;
  if (*offset % 4 != 0) return false;
  return *offset <= kCellBytes - 4;
}

napi_value CellReadUInt32(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2];
  void* data = nullptr;
  uint32_t offset = 0;
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, &data) != napi_ok || data == nullptr ||
      argc < 2 || !CellOffset(env, argv[1], &offset)) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell read request is out of bounds");
    return nullptr;
  }
  auto* job = static_cast<LaunchJob*>(data);
  if (job->view == nullptr) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell is not mapped");
    return nullptr;
  }
  const LONG value =
      InterlockedCompareExchange(reinterpret_cast<volatile LONG*>(job->view + offset), 0, 0);
  napi_value result;
  if (napi_create_uint32(env, static_cast<uint32_t>(value), &result) != napi_ok) return nullptr;
  return result;
}

napi_value CellOrUInt32(napi_env env, napi_callback_info info) {
  size_t argc = 3;
  napi_value argv[3];
  void* data = nullptr;
  uint32_t offset = 0;
  uint32_t mask = 0;
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, &data) != napi_ok || data == nullptr ||
      argc < 3 || !CellOffset(env, argv[1], &offset) ||
      napi_get_value_uint32(env, argv[2], &mask) != napi_ok) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell decision request is out of bounds");
    return nullptr;
  }
  auto* job = static_cast<LaunchJob*>(data);
  if (job->view == nullptr) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell is not mapped");
    return nullptr;
  }
  // One interlocked OR: a later claim compare-and-set on the same control word
  // either observes CLOSED or wins before it. The parent never reads then writes.
  const LONG previous =
      InterlockedOr(reinterpret_cast<volatile LONG*>(job->view + offset), static_cast<LONG>(mask));
  napi_value result;
  if (napi_create_uint32(env, static_cast<uint32_t>(previous), &result) != napi_ok) return nullptr;
  return result;
}

// Per-attempt release. Environment teardown is not successful attempt cleanup, so
// the launching attempt can free its own mapping when it settles.
napi_value CellRelease(napi_env env, napi_callback_info info) {
  size_t argc = 0;
  void* data = nullptr;
  if (napi_get_cb_info(env, info, &argc, nullptr, nullptr, &data) != napi_ok || data == nullptr) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell release request is invalid");
    return nullptr;
  }
  ReleaseLaunchView(static_cast<LaunchJob*>(data));
  return nullptr;
}

napi_value StartOwnershipLaunch(napi_env env, napi_callback_info info);
void ExecuteOwnershipLaunch(napi_env env, void* data);
void CompleteOwnershipLaunch(napi_env env, napi_status status, void* data);

napi_value LaunchOwnershipChild(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr) != napi_ok || argc < 1) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the exact-child launch request is required");
    return nullptr;
  }
  napi_valuetype options_type;
  napi_typeof(env, argv[0], &options_type);
  if (options_type != napi_object) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the exact-child launch request must be an object");
    return nullptr;
  }

  napi_value command_value;
  napi_value args_value;
  napi_value cwd_value;
  napi_value attempt_value;
  napi_value image_value;
  napi_value environment_value;
  if (napi_get_named_property(env, argv[0], "command", &command_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "args", &args_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "cwd", &cwd_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "attempt", &attempt_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "cellImage", &image_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "environment", &environment_value) != napi_ok) {
    Throw(env, "LAUNCH_INVALID_REQUEST",
          "command, args, cwd, attempt, cellImage and environment are required");
    return nullptr;
  }

  std::wstring command;
  std::wstring cwd;
  std::string attempt;
  std::vector<std::wstring> child_arguments;
  if (!GetWide(env, command_value, &command) || !GetWide(env, cwd_value, &cwd) ||
      !GetUtf8(env, attempt_value, &attempt) ||
      !ReadChildArguments(env, args_value, &child_arguments)) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the exact-child command, cwd or arguments are malformed");
    return nullptr;
  }
  if (!IsWindowsAbsolutePath(command) || !IsWindowsAbsolutePath(cwd) ||
      command.find(L'\0') != std::wstring::npos) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the exact-child command and cwd must be absolute paths");
    return nullptr;
  }
  unsigned char attempt_bytes[kCellAttemptBytes] = {};
  if (!AttemptBytes(attempt, attempt_bytes)) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the expected launch attempt identity is malformed");
    return nullptr;
  }

  std::string image;
  if (!GetBufferBytes(env, image_value, &image) || image.size() != kCellBytes) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the effect-claim cell image must be exactly 64 bytes");
    return nullptr;
  }
  const auto* image_bytes = reinterpret_cast<const unsigned char*>(image.data());
  if (image_bytes[kCellControlOffset] != 0 || image_bytes[kCellControlOffset + 1] != 0 ||
      image_bytes[kCellControlOffset + 2] != 0 || image_bytes[kCellControlOffset + 3] != 0) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the effect-claim cell image must start open");
    return nullptr;
  }
  uint32_t image_magic = 0;
  uint32_t image_version = 0;
  std::memcpy(&image_magic, image_bytes + kCellMagicOffset, sizeof(image_magic));
  std::memcpy(&image_version, image_bytes + kCellVersionOffset, sizeof(image_version));
  if (image_magic != kCellMagic || image_version != kCellVersion) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the effect-claim cell image has an unknown format");
    return nullptr;
  }
  if (std::memcmp(image_bytes + kCellAttemptOffset, attempt_bytes, kCellAttemptBytes) != 0) {
    Throw(env, "LAUNCH_INVALID_REQUEST",
          "the effect-claim cell image is bound to a different launch attempt");
    return nullptr;
  }

  // The selected child environment is supplied for every automatic launch so the
  // child keeps ordinary configuration and credential-source behavior. The block
  // is built now, but no process exists yet.
  std::wstring environment_block;
  if (!ReadEnvironmentBlock(env, environment_value, &environment_block)) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the exact-child environment is malformed");
    return nullptr;
  }

  std::wstring command_line;
  QuoteArgument(command, &command_line);
  for (const std::wstring& argument : child_arguments) {
    command_line.push_back(L' ');
    QuoteArgument(argument, &command_line);
  }
  if (command_line.size() >= kMaxChildCommandLineChars) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the exact-child command line is too long");
    return nullptr;
  }

  LaunchResources resources;

  // One bounded, unnamed section. PAGE_READWRITE grants no execute right; the
  // mapping the child receives is the same read/write range.
  resources.section =
      CreateFileMappingW(INVALID_HANDLE_VALUE, nullptr, PAGE_READWRITE, 0, kCellBytes, nullptr);
  if (resources.section == nullptr) {
    Throw(env, "LAUNCH_SECTION_FAILED", "the shared effect-claim section could not be created");
    return nullptr;
  }
  resources.view = MapViewOfFile(resources.section, FILE_MAP_READ | FILE_MAP_WRITE, 0, 0, kCellBytes);
  if (resources.view == nullptr) {
    Throw(env, "LAUNCH_SECTION_FAILED", "the shared effect-claim section could not be mapped");
    return nullptr;
  }
  auto* cell_bytes = static_cast<unsigned char*>(resources.view);
  // Publish the body first and the magic last. No child exists yet, so a started
  // child can never observe a partially published cell.
  std::memset(cell_bytes, 0, kCellBytes);
  std::memcpy(cell_bytes + kCellVersionOffset, image_bytes + kCellVersionOffset,
              kCellBytes - kCellVersionOffset);
  std::memcpy(cell_bytes + kCellControlOffset, image_bytes + kCellControlOffset, 4);
  InterlockedExchange(reinterpret_cast<volatile LONG*>(cell_bytes + kCellMagicOffset),
                      static_cast<LONG>(kCellMagic));

  // The ticket owns the parent section and mapping from here. The local resource
  // guard must not close them when preparation returns.
  auto* job = new LaunchJob{};
  job->env = env;
  job->command = command;
  job->command_line = command_line;
  job->environment_block = environment_block;
  job->cwd = cwd;
  job->attempt = attempt;
  std::memcpy(job->attempt_bytes, attempt_bytes, kCellAttemptBytes);
  job->section = resources.section;
  job->view = cell_bytes;
  resources.section = nullptr;
  resources.view = nullptr;

  napi_value attempt_result;
  napi_value cell;
  napi_value cell_length;
  napi_value read_function;
  napi_value or_function;
  napi_value release_function;
  napi_value launch_function;
  napi_value result;
  bool built =
      napi_create_object(env, &result) == napi_ok &&
      napi_create_string_utf8(env, attempt.c_str(), attempt.size(), &attempt_result) == napi_ok &&
      napi_create_object(env, &cell) == napi_ok &&
      napi_create_uint32(env, kCellBytes, &cell_length) == napi_ok &&
      napi_create_function(env, "readUInt32", NAPI_AUTO_LENGTH, CellReadUInt32, job,
                           &read_function) == napi_ok &&
      napi_create_function(env, "orUInt32", NAPI_AUTO_LENGTH, CellOrUInt32, job,
                           &or_function) == napi_ok &&
      napi_create_function(env, "release", NAPI_AUTO_LENGTH, CellRelease, job,
                           &release_function) == napi_ok &&
      napi_create_function(env, "launch", NAPI_AUTO_LENGTH, StartOwnershipLaunch, job,
                           &launch_function) == napi_ok &&
      napi_set_named_property(env, cell, "byteLength", cell_length) == napi_ok &&
      napi_set_named_property(env, cell, "readUInt32", read_function) == napi_ok &&
      napi_set_named_property(env, cell, "orUInt32", or_function) == napi_ok &&
      napi_set_named_property(env, cell, "release", release_function) == napi_ok &&
      napi_set_named_property(env, result, "attempt", attempt_result) == napi_ok &&
      napi_set_named_property(env, result, "cell", cell) == napi_ok &&
      napi_set_named_property(env, result, "launch", launch_function) == napi_ok;
  if (!built) {
    delete job;
    Throw(env, "LAUNCH_TRANSFER_FAILED", "the exact-child launch ticket could not be created");
    return nullptr;
  }
  if (napi_add_env_cleanup_hook(env, CleanupLaunchJob, job) != napi_ok) {
    delete job;
    Throw(env, "LAUNCH_TRANSFER_FAILED", "the exact-child launch lifetime could not be registered");
    return nullptr;
  }
  return result;
}

napi_value StartOwnershipLaunch(napi_env env, napi_callback_info info) {
  size_t argc = 0;
  void* data = nullptr;
  if (napi_get_cb_info(env, info, &argc, nullptr, nullptr, &data) != napi_ok || data == nullptr) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the exact-child launch ticket is unavailable");
    return nullptr;
  }
  auto* job = static_cast<LaunchJob*>(data);
  if (job->launched) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the exact-child launch was already scheduled");
    return nullptr;
  }
  if (job->released || job->view == nullptr) {
    Throw(env, "LAUNCH_INVALID_REQUEST", "the shared effect-claim cell was released before launch");
    return nullptr;
  }
  const LONG control = InterlockedCompareExchange(
      reinterpret_cast<volatile LONG*>(job->view + kCellControlOffset), 0, 0);
  if ((control & 1) != 0) {
    Throw(env, "LAUNCH_CANCELLED",
          "the launching attempt closed the shared effect claim before launch was scheduled");
    return nullptr;
  }
  job->launched = true;
  napi_value promise;
  if (napi_create_promise(env, &job->deferred, &promise) != napi_ok) {
    job->launched = false;
    Throw(env, "LAUNCH_PROCESS_FAILED", "the exact-child launch promise could not be created");
    return nullptr;
  }
  napi_value resource_name;
  if (napi_create_string_utf8(env, "proceed-ownership-launch", NAPI_AUTO_LENGTH, &resource_name) !=
          napi_ok ||
      napi_create_async_work(env, nullptr, resource_name, ExecuteOwnershipLaunch,
                             CompleteOwnershipLaunch, job, &job->work) != napi_ok) {
    job->launched = false;
    napi_value schedule_code;
    napi_value schedule_message;
    napi_value schedule_error;
    napi_create_string_utf8(env, "LAUNCH_PROCESS_FAILED", NAPI_AUTO_LENGTH, &schedule_code);
    napi_create_string_utf8(env, "the exact-child launch could not be scheduled",
                            NAPI_AUTO_LENGTH, &schedule_message);
    napi_create_error(env, schedule_code, schedule_message, &schedule_error);
    napi_reject_deferred(env, job->deferred, schedule_error);
    job->deferred = nullptr;
    Throw(env, "LAUNCH_PROCESS_FAILED", "the exact-child launch could not be scheduled");
    return nullptr;
  }
  if (napi_queue_async_work(env, job->work) != napi_ok) {
    napi_delete_async_work(env, job->work);
    job->work = nullptr;
    job->launched = false;
    napi_value queue_code;
    napi_value queue_message;
    napi_value queue_error;
    napi_create_string_utf8(env, "LAUNCH_PROCESS_FAILED", NAPI_AUTO_LENGTH, &queue_code);
    napi_create_string_utf8(env, "the exact-child launch could not be queued", NAPI_AUTO_LENGTH,
                            &queue_message);
    napi_create_error(env, queue_code, queue_message, &queue_error);
    napi_reject_deferred(env, job->deferred, queue_error);
    job->deferred = nullptr;
    Throw(env, "LAUNCH_PROCESS_FAILED", "the exact-child launch could not be queued");
    return nullptr;
  }
  return promise;
}

void ExecuteOwnershipLaunch(napi_env /*env*/, void* data) {
  auto* job = static_cast<LaunchJob*>(data);
  LaunchResources resources;

  SECURITY_ATTRIBUTES inheritable{};
  inheritable.nLength = sizeof(inheritable);
  inheritable.bInheritHandle = TRUE;
  if (!CreatePipe(&resources.stdin_read, &resources.stdin_write, &inheritable, 0)) {
    job->failure = ERROR_OPEN_FAILED;
    job->failure_message = "the private bootstrap channel could not be created";
    return;
  }
  if (!SetHandleInformation(resources.stdin_write, HANDLE_FLAG_INHERIT, 0)) {
    job->failure = ERROR_INVALID_HANDLE;
    job->failure_message = "the private bootstrap channel could not be constrained";
    return;
  }
  resources.null_output =
      CreateFileW(L"NUL", GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, &inheritable,
                  OPEN_EXISTING, 0, nullptr);
  if (resources.null_output == INVALID_HANDLE_VALUE) {
    resources.null_output = nullptr;
    job->failure = ERROR_OPEN_FAILED;
    job->failure_message = "the child's standard output could not be directed";
    return;
  }

  SIZE_T attribute_size = 0;
  InitializeProcThreadAttributeList(nullptr, 1, 0, &attribute_size);
  std::vector<unsigned char> attribute_buffer(attribute_size);
  auto* attribute_list =
      reinterpret_cast<LPPROC_THREAD_ATTRIBUTE_LIST>(attribute_buffer.data());
  if (InitializeProcThreadAttributeList(attribute_list, 1, 0, &attribute_size) == FALSE) {
    job->failure = GetLastError();
    job->failure_message = "the exact-child handle set could not be constrained";
    return;
  }
  HANDLE inherit_list[2] = {resources.stdin_read, resources.null_output};
  if (!UpdateProcThreadAttribute(attribute_list, 0, PROC_THREAD_ATTRIBUTE_HANDLE_LIST, inherit_list,
                                 sizeof(inherit_list), nullptr, nullptr)) {
    DeleteProcThreadAttributeList(attribute_list);
    job->failure = GetLastError();
    job->failure_message = "the exact-child handle set could not be constrained";
    return;
  }

  STARTUPINFOEXW startup{};
  startup.StartupInfo.cb = sizeof(startup);
  startup.StartupInfo.dwFlags = STARTF_USESTDHANDLES;
  startup.StartupInfo.hStdInput = resources.stdin_read;
  startup.StartupInfo.hStdOutput = resources.null_output;
  startup.StartupInfo.hStdError = resources.null_output;
  startup.lpAttributeList = attribute_list;
  PROCESS_INFORMATION process{};
  const DWORD flags =
      EXTENDED_STARTUPINFO_PRESENT | CREATE_SUSPENDED | DETACHED_PROCESS | CREATE_UNICODE_ENVIRONMENT;
  // The exact child, started suspended and detached. No shell is involved. The
  // child receives only the selected environment block (not the parent's raw
  // environment), and no attempt or handle value travels in it.
  const BOOL created =
      CreateProcessW(job->command.c_str(), job->command_line.data(), nullptr, nullptr, TRUE, flags,
                     job->environment_block.data(), job->cwd.c_str(), &startup.StartupInfo,
                     &process);
  DeleteProcThreadAttributeList(attribute_list);
  if (!created) {
    job->failure = GetLastError();
    job->failure_message = "the exact broker child could not be started";
    return;
  }
  resources.child = process.hProcess;
  resources.thread = process.hThread;
  resources.child_started = true;

  HANDLE child_section = nullptr;
  if (!DuplicateHandle(GetCurrentProcess(), job->section, resources.child, &child_section,
                       FILE_MAP_READ | FILE_MAP_WRITE, FALSE, 0)) {
    job->failure = GetLastError();
    job->failure_message = "the shared effect-claim section could not be transferred";
    return;
  }
  HANDLE child_parent = nullptr;
  if (!DuplicateHandle(GetCurrentProcess(), GetCurrentProcess(), resources.child, &child_parent,
                       SYNCHRONIZE, FALSE, 0)) {
    job->failure = GetLastError();
    job->failure_message = "the parent lifetime handle could not be transferred";
    return;
  }

  BootstrapFrame frame{};
  frame.magic = kFrameMagic;
  frame.version = kFrameVersion;
  frame.byte_length = kFrameBytes;
  frame.section_handle = static_cast<uint64_t>(reinterpret_cast<uintptr_t>(child_section));
  frame.parent_handle = static_cast<uint64_t>(reinterpret_cast<uintptr_t>(child_parent));
  std::memcpy(frame.attempt, job->attempt_bytes, kCellAttemptBytes);
  // One fixed 48-byte write into an empty pipe. It cannot fill the pipe buffer, so
  // the parent never blocks on launch I/O and never waits for the child to read.
  DWORD written = 0;
  if (!WriteFile(resources.stdin_write, &frame, sizeof(frame), &written, nullptr) ||
      written != sizeof(frame)) {
    job->failure = GetLastError();
    job->failure_message = "the private bootstrap frame could not be delivered";
    return;
  }
  CloseHandle(resources.stdin_write);
  resources.stdin_write = nullptr;

  // The shared cell is the authority. After all blocking work and before the
  // child can act, a close that already won this boundary leaves the child
  // suspended and terminated. A close that races the resume still reaches the
  // child's first claim as CLOSED.
  const LONG control = InterlockedCompareExchange(
      reinterpret_cast<volatile LONG*>(job->view + kCellControlOffset), 0, 0);
  if ((control & 1) != 0) {
    TerminateProcess(resources.child, 1);
    job->failure = ERROR_OPERATION_ABORTED;
    job->failure_message =
        "the launching attempt closed the shared effect claim before the child started";
    return;
  }
  if (ResumeThread(resources.thread) == static_cast<DWORD>(-1)) {
    job->failure = GetLastError();
    job->failure_message = "the exact broker child could not be resumed";
    return;
  }
  resources.child_resumed = true;
  job->pid = process.dwProcessId;
  job->failure = 0;
  job->failure_message = nullptr;
}

void CompleteOwnershipLaunch(napi_env env, napi_status status, void* data) {
  auto* job = static_cast<LaunchJob*>(data);
  job->completed = true;
  if (job->work != nullptr) {
    napi_delete_async_work(env, job->work);
    job->work = nullptr;
  }
  napi_value code = nullptr;
  napi_value message = nullptr;
  napi_value error = nullptr;
  const char* failure_message =
      job->failure_message != nullptr ? job->failure_message
                                      : "the exact broker child could not be started";
  if (status != napi_ok || job->failure != 0) {
    napi_create_string_utf8(env, "LAUNCH_PROCESS_FAILED", NAPI_AUTO_LENGTH, &code);
    napi_create_string_utf8(env, failure_message, NAPI_AUTO_LENGTH, &message);
    napi_create_error(env, code, message, &error);
    napi_reject_deferred(env, job->deferred, error);
    if (job->released) job->ReleaseView();
    return;
  }
  // A close that raced the completion still decides: the launch result is never
  // admitted after the parent closed the shared cell.
  const LONG control =
      job->view == nullptr
          ? 1
          : InterlockedCompareExchange(
                reinterpret_cast<volatile LONG*>(job->view + kCellControlOffset), 0, 0);
  if ((control & 1) != 0) {
    napi_create_string_utf8(env, "BROKER_UNAVAILABLE", NAPI_AUTO_LENGTH, &code);
    napi_create_string_utf8(
        env, "the launching attempt closed the shared effect claim before the launch completed",
        NAPI_AUTO_LENGTH, &message);
    napi_create_error(env, code, message, &error);
    napi_reject_deferred(env, job->deferred, error);
    if (job->released) job->ReleaseView();
    return;
  }

  napi_value attempt_result;
  napi_value pid_result;
  napi_value frame_result;
  napi_value handles_result;
  napi_value section_name;
  napi_value parent_name;
  napi_value result;
  bool built =
      napi_create_object(env, &result) == napi_ok &&
      napi_create_array_with_length(env, 2, &handles_result) == napi_ok &&
      napi_create_string_utf8(env, "section", NAPI_AUTO_LENGTH, &section_name) == napi_ok &&
      napi_create_string_utf8(env, "parent", NAPI_AUTO_LENGTH, &parent_name) == napi_ok &&
      napi_set_element(env, handles_result, 0, section_name) == napi_ok &&
      napi_set_element(env, handles_result, 1, parent_name) == napi_ok &&
      napi_create_string_utf8(env, job->attempt.c_str(), job->attempt.size(), &attempt_result) ==
          napi_ok &&
      napi_create_uint32(env, job->pid, &pid_result) == napi_ok &&
      napi_create_uint32(env, kFrameBytes, &frame_result) == napi_ok &&
      napi_set_named_property(env, result, "attempt", attempt_result) == napi_ok &&
      napi_set_named_property(env, result, "pid", pid_result) == napi_ok &&
      napi_set_named_property(env, result, "frameBytes", frame_result) == napi_ok &&
      napi_set_named_property(env, result, "handles", handles_result) == napi_ok;
  if (!built) {
    napi_create_string_utf8(env, "LAUNCH_PROCESS_FAILED", NAPI_AUTO_LENGTH, &code);
    napi_create_string_utf8(env, "the exact-child launch receipt could not be created",
                            NAPI_AUTO_LENGTH, &message);
    napi_create_error(env, code, message, &error);
    napi_reject_deferred(env, job->deferred, error);
    if (job->released) job->ReleaseView();
    return;
  }
  napi_resolve_deferred(env, job->deferred, result);
  if (job->released) job->ReleaseView();
}

// ---------------------------------------------------------------------------
// Exact-child consumption of the transferred shared cell (row 8.3).
//
// The child received the section handle and a SYNCHRONIZE-only parent handle in
// the bounded bootstrap frame. It maps the section read/write, closes the section
// handle (the mapping keeps the section alive), and exposes the 8.1 child decision
// operations. The parent handle is released with the mapping; environment teardown
// is only a last resort. The cell is never executable.
// ---------------------------------------------------------------------------

struct ChildClaim {
  unsigned char* view = nullptr;
  HANDLE parent_handle = nullptr;
  bool released = false;
};

void ReleaseChildClaim(ChildClaim* claim) {
  if (claim == nullptr || claim->released) return;
  claim->released = true;
  if (claim->view != nullptr) {
    UnmapViewOfFile(claim->view);
    claim->view = nullptr;
  }
  if (claim->parent_handle != nullptr) {
    CloseHandle(claim->parent_handle);
    claim->parent_handle = nullptr;
  }
}

void CleanupChildClaim(void* data) {
  auto* claim = static_cast<ChildClaim*>(data);
  ReleaseChildClaim(claim);
  delete claim;
}

bool ChildOffset(napi_env env, napi_value value, uint32_t width, uint32_t* offset) {
  if (napi_get_value_uint32(env, value, offset) != napi_ok) return false;
  if (*offset % width != 0) return false;
  return *offset <= kCellBytes - width;
}

napi_value ChildReadUInt32(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2];
  void* data = nullptr;
  uint32_t offset = 0;
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, &data) != napi_ok || data == nullptr ||
      argc < 2 || !ChildOffset(env, argv[1], 4, &offset)) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell child read is out of bounds");
    return nullptr;
  }
  auto* claim = static_cast<ChildClaim*>(data);
  if (claim->view == nullptr) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell is not mapped");
    return nullptr;
  }
  const LONG value =
      InterlockedCompareExchange(reinterpret_cast<volatile LONG*>(claim->view + offset), 0, 0);
  napi_value result;
  if (napi_create_uint32(env, static_cast<uint32_t>(value), &result) != napi_ok) return nullptr;
  return result;
}

napi_value ChildReadBytes(napi_env env, napi_callback_info info) {
  size_t argc = 3;
  napi_value argv[3];
  void* data = nullptr;
  uint32_t offset = 0;
  uint32_t length = 0;
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, &data) != napi_ok || data == nullptr ||
      argc < 3 || napi_get_value_uint32(env, argv[1], &offset) != napi_ok ||
      napi_get_value_uint32(env, argv[2], &length) != napi_ok || length == 0 ||
      offset > kCellBytes || length > kCellBytes - offset) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell child byte read is out of bounds");
    return nullptr;
  }
  auto* claim = static_cast<ChildClaim*>(data);
  if (claim->view == nullptr) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell is not mapped");
    return nullptr;
  }
  napi_value result;
  if (napi_create_buffer_copy(env, length, claim->view + offset, nullptr, &result) != napi_ok) {
    return nullptr;
  }
  return result;
}

napi_value ChildReadBigUInt64(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2];
  void* data = nullptr;
  uint32_t offset = 0;
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, &data) != napi_ok || data == nullptr ||
      argc < 2 || !ChildOffset(env, argv[1], 8, &offset)) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell child deadline read is out of bounds");
    return nullptr;
  }
  auto* claim = static_cast<ChildClaim*>(data);
  if (claim->view == nullptr) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell is not mapped");
    return nullptr;
  }
  uint64_t value = 0;
  std::memcpy(&value, claim->view + offset, sizeof(value));
  napi_value result;
  if (napi_create_bigint_uint64(env, value, &result) != napi_ok) return nullptr;
  return result;
}

napi_value ChildCompareAndSetUInt32(napi_env env, napi_callback_info info) {
  size_t argc = 4;
  napi_value argv[4];
  void* data = nullptr;
  uint32_t offset = 0;
  uint32_t expected = 0;
  uint32_t next = 0;
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, &data) != napi_ok || data == nullptr ||
      argc < 4 || !ChildOffset(env, argv[1], 4, &offset) ||
      napi_get_value_uint32(env, argv[2], &expected) != napi_ok ||
      napi_get_value_uint32(env, argv[3], &next) != napi_ok) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell child decision request is invalid");
    return nullptr;
  }
  auto* claim = static_cast<ChildClaim*>(data);
  if (claim->view == nullptr) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell is not mapped");
    return nullptr;
  }
  // One interlocked compare-and-set: a parent close that already won the control
  // word makes this return the changed value, which the caller refuses.
  const LONG previous = InterlockedCompareExchange(
      reinterpret_cast<volatile LONG*>(claim->view + offset), static_cast<LONG>(next),
      static_cast<LONG>(expected));
  napi_value result;
  if (napi_create_uint32(env, static_cast<uint32_t>(previous), &result) != napi_ok) return nullptr;
  return result;
}

napi_value ChildRelease(napi_env env, napi_callback_info info) {
  size_t argc = 0;
  void* data = nullptr;
  if (napi_get_cb_info(env, info, &argc, nullptr, nullptr, &data) != napi_ok || data == nullptr) {
    Throw(env, "EFFECT_CLAIM_CELL_RANGE", "the shared claim cell child release request is invalid");
    return nullptr;
  }
  ReleaseChildClaim(static_cast<ChildClaim*>(data));
  return nullptr;
}

napi_value OpenOwnershipClaimChild(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  if (napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr) != napi_ok || argc < 1) {
    Throw(env, "CLAIM_OPEN_INVALID_REQUEST", "the child claim open request is required");
    return nullptr;
  }
  napi_valuetype options_type;
  napi_typeof(env, argv[0], &options_type);
  if (options_type != napi_object) {
    Throw(env, "CLAIM_OPEN_INVALID_REQUEST", "the child claim open request must be an object");
    return nullptr;
  }
  napi_value section_value;
  napi_value parent_value;
  napi_value attempt_value;
  if (napi_get_named_property(env, argv[0], "sectionHandle", &section_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "parentHandle", &parent_value) != napi_ok ||
      napi_get_named_property(env, argv[0], "attempt", &attempt_value) != napi_ok) {
    Throw(env, "CLAIM_OPEN_INVALID_REQUEST", "sectionHandle, parentHandle and attempt are required");
    return nullptr;
  }
  uint64_t section_bits = 0;
  uint64_t parent_bits = 0;
  bool lossless = false;
  if (napi_get_value_bigint_uint64(env, section_value, &section_bits, &lossless) != napi_ok ||
      !lossless ||
      napi_get_value_bigint_uint64(env, parent_value, &parent_bits, &lossless) != napi_ok ||
      !lossless) {
    Throw(env, "CLAIM_OPEN_INVALID_REQUEST", "the transferred handles are malformed");
    return nullptr;
  }
  std::string attempt;
  unsigned char attempt_bytes[kCellAttemptBytes] = {};
  if (!GetUtf8(env, attempt_value, &attempt) || !AttemptBytes(attempt, attempt_bytes)) {
    Throw(env, "CLAIM_OPEN_INVALID_REQUEST", "the expected attempt identity is malformed");
    return nullptr;
  }
  HANDLE section = reinterpret_cast<HANDLE>(static_cast<uintptr_t>(section_bits));
  HANDLE parent = reinterpret_cast<HANDLE>(static_cast<uintptr_t>(parent_bits));
  if (section == nullptr || section == INVALID_HANDLE_VALUE) {
    Throw(env, "CLAIM_OPEN_INVALID_REQUEST", "the transferred section handle is invalid");
    return nullptr;
  }
  void* view = MapViewOfFile(section, FILE_MAP_READ | FILE_MAP_WRITE, 0, 0, kCellBytes);
  if (view == nullptr) {
    Throw(env, "CLAIM_OPEN_FAILED", "the transferred shared claim section could not be mapped");
    return nullptr;
  }
  // The section handle is no longer needed; the mapping keeps the section alive.
  CloseHandle(section);
  auto* bytes = static_cast<unsigned char*>(view);
  uint32_t magic = 0;
  uint32_t version = 0;
  std::memcpy(&magic, bytes + kCellMagicOffset, sizeof(magic));
  std::memcpy(&version, bytes + kCellVersionOffset, sizeof(version));
  if (magic != kCellMagic || version != kCellVersion ||
      std::memcmp(bytes + kCellAttemptOffset, attempt_bytes, kCellAttemptBytes) != 0) {
    UnmapViewOfFile(view);
    if (parent != nullptr) CloseHandle(parent);
    Throw(env, "CLAIM_OPEN_FAILED",
          "the transferred shared claim cell is malformed or bound to another attempt");
    return nullptr;
  }
  auto* claim = new ChildClaim{bytes, parent, false};
  napi_value cell;
  napi_value cell_length;
  napi_value read_function;
  napi_value bytes_function;
  napi_value deadline_function;
  napi_value cas_function;
  napi_value release_function;
  bool built =
      napi_create_object(env, &cell) == napi_ok &&
      napi_create_uint32(env, kCellBytes, &cell_length) == napi_ok &&
      napi_create_function(env, "readUInt32", NAPI_AUTO_LENGTH, ChildReadUInt32, claim,
                           &read_function) == napi_ok &&
      napi_create_function(env, "readBytes", NAPI_AUTO_LENGTH, ChildReadBytes, claim,
                           &bytes_function) == napi_ok &&
      napi_create_function(env, "readBigUInt64", NAPI_AUTO_LENGTH, ChildReadBigUInt64, claim,
                           &deadline_function) == napi_ok &&
      napi_create_function(env, "compareAndSetUInt32", NAPI_AUTO_LENGTH, ChildCompareAndSetUInt32,
                           claim, &cas_function) == napi_ok &&
      napi_create_function(env, "release", NAPI_AUTO_LENGTH, ChildRelease, claim,
                           &release_function) == napi_ok &&
      napi_set_named_property(env, cell, "byteLength", cell_length) == napi_ok &&
      napi_set_named_property(env, cell, "readUInt32", read_function) == napi_ok &&
      napi_set_named_property(env, cell, "readBytes", bytes_function) == napi_ok &&
      napi_set_named_property(env, cell, "readBigUInt64", deadline_function) == napi_ok &&
      napi_set_named_property(env, cell, "compareAndSetUInt32", cas_function) == napi_ok &&
      napi_set_named_property(env, cell, "release", release_function) == napi_ok;
  if (!built) {
    delete claim;
    Throw(env, "CLAIM_OPEN_FAILED", "the child claim operations could not be created");
    return nullptr;
  }
  if (napi_add_env_cleanup_hook(env, CleanupChildClaim, claim) != napi_ok) {
    delete claim;
    Throw(env, "CLAIM_OPEN_FAILED", "the child claim lifetime could not be registered");
    return nullptr;
  }
  return cell;
}

}  // namespace

NAPI_MODULE_INIT() {
  napi_value open_function;
  napi_value close_function;
  napi_value replace_function;
  napi_value observe_function;
  napi_value launch_function;
  napi_value open_child_function;
  napi_create_function(env, "openLifetimeLock", NAPI_AUTO_LENGTH, OpenLifetimeLock, nullptr,
                       &open_function);
  napi_create_function(env, "closeLifetimeLock", NAPI_AUTO_LENGTH, CloseLifetimeLock, nullptr,
                       &close_function);
  napi_create_function(env, "replaceOwnershipRecord", NAPI_AUTO_LENGTH, ReplaceOwnershipRecord,
                       nullptr, &replace_function);
  napi_create_function(env, "observeOwnershipRecord", NAPI_AUTO_LENGTH, ObserveOwnershipRecord,
                       nullptr, &observe_function);
  napi_create_function(env, "launchOwnershipChild", NAPI_AUTO_LENGTH, LaunchOwnershipChild,
                       nullptr, &launch_function);
  napi_create_function(env, "openOwnershipClaimChild", NAPI_AUTO_LENGTH, OpenOwnershipClaimChild,
                       nullptr, &open_child_function);
  napi_set_named_property(env, exports, "openLifetimeLock", open_function);
  napi_set_named_property(env, exports, "closeLifetimeLock", close_function);
  napi_set_named_property(env, exports, "replaceOwnershipRecord", replace_function);
  napi_set_named_property(env, exports, "observeOwnershipRecord", observe_function);
  napi_set_named_property(env, exports, "launchOwnershipChild", launch_function);
  napi_set_named_property(env, exports, "openOwnershipClaimChild", open_child_function);
  return exports;
}
