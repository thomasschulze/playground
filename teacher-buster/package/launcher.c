/* TeacherBuster.exe - tiny launcher: starts the bundled VICE (x64sc) with the game.
 * Extra command line arguments are passed through to VICE (e.g. -fullscreen). */
#include <windows.h>
#include <stdio.h>
#include <string.h>

int main(int argc, char **argv)
{
    char dir[MAX_PATH], cmd[4 * MAX_PATH], *slash;
    int i;
    DWORD n = GetModuleFileNameA(NULL, dir, MAX_PATH);
    if (n == 0 || n >= MAX_PATH) return 1;
    slash = strrchr(dir, '\\');
    if (slash) *slash = 0;

    snprintf(cmd, sizeof cmd,
             "\"%s\\vice\\x64sc.exe\" -default -autostartprgmode 1 "
             "-autostart \"%s\\teacherbuster.prg\"", dir, dir);
    for (i = 1; i < argc; i++) {
        strncat(cmd, " ", sizeof cmd - strlen(cmd) - 1);
        strncat(cmd, argv[i], sizeof cmd - strlen(cmd) - 1);
    }

    STARTUPINFOA si; PROCESS_INFORMATION pi;
    ZeroMemory(&si, sizeof si); si.cb = sizeof si;
    char wd[MAX_PATH + 16];
    snprintf(wd, sizeof wd, "%s\\vice", dir);
    if (!CreateProcessA(NULL, cmd, NULL, NULL, FALSE, 0, NULL, wd, &si, &pi)) {
        MessageBoxA(NULL, "Could not start vice\\x64sc.exe.\nPlease unpack the whole zip file first.",
                    "Teacher Buster", MB_ICONERROR);
        return 1;
    }
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    return 0;
}
