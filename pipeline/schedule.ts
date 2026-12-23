import { execFileSync } from 'node:child_process';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TASK = 'Snowglobe snow update';
const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * conhost hides the window, but it mangles nested quotes, so the real command lives in a script file.
 * It also swallows the exit code: Task Scheduler always shows success. Trust `npm run status` instead.
 */
const SCRIPT = 'pipeline\\state\\update.cmd';
/** Every hour, as the signed-in user, without a window. Catches up after sleep, works on battery, never wakes the PC. */
export function taskXml(user: string, root: string): string {
  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>Checks hourly which Snowglobe ski data is due and refreshes it. Remove with: npm run unschedule</Description></RegistrationInfo>
  <Triggers><TimeTrigger><Repetition><Interval>PT1H</Interval></Repetition><StartBoundary>2026-01-01T00:07:00</StartBoundary></TimeTrigger></Triggers>
  <Principals><Principal id="Author"><UserId>${xml(user)}</UserId><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>true</RunOnlyIfNetworkAvailable>
    <WakeToRun>false</WakeToRun>
    <ExecutionTimeLimit>PT50M</ExecutionTimeLimit>
  </Settings>
  <Actions Context="Author"><Exec><Command>%SystemRoot%\\System32\\conhost.exe</Command><Arguments>${xml(`--headless %SystemRoot%\\System32\\cmd.exe /d /c ${SCRIPT}`)}</Arguments><WorkingDirectory>${xml(root)}</WorkingDirectory></Exec></Actions>
</Task>`;
}
export function schedule(remove = false) {
  if (process.platform !== 'win32') throw new Error('This sets up Windows Task Scheduler. Elsewhere, run `npm run update` hourly from cron.');
  if (remove) { execFileSync('schtasks', ['/Delete', '/TN', TASK, '/F'], { stdio: 'inherit' }); return; }
  const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\\$/, '');
  mkdirSync(join(root, 'pipeline/state'), { recursive: true });
  mkdirSync(join(root, 'pipeline/out'), { recursive: true });
  writeFileSync(join(root, SCRIPT), `@echo off\r\n"${process.execPath}" pipeline\\cli.ts update >> pipeline\\out\\update.log 2>&1\r\n`);
  const file = join(tmpdir(), `snowglobe-task-${process.pid}.xml`);
  writeFileSync(file, `\ufeff${taskXml(execFileSync('whoami', { encoding: 'utf8' }).trim(), root)}`, 'utf16le');
  try { execFileSync('schtasks', ['/Create', '/TN', TASK, '/XML', file, '/F'], { stdio: 'inherit' }); } finally { unlinkSync(file); }
}
/** True on a connection Windows calls metered. Unknown counts as metered, because the weekly download is about 300 MB. */
export function metered(): boolean {
  if (process.platform !== 'win32') return false;
  try {
    const cost = execFileSync('powershell', ['-NoProfile', '-Command', '[void][Windows.Networking.Connectivity.NetworkInformation,Windows.Networking.Connectivity,ContentType=WindowsRuntime]; [Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile().GetConnectionCost().NetworkCostType'], { encoding: 'utf8', windowsHide: true, timeout: 30_000 });
    return cost.trim() !== 'Unrestricted';
  } catch { return true; }
}
