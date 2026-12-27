// Sync and backup, and the settings of this device.
import { useState } from 'react';
import type { PairedDevice } from '../../model/types.ts';
import { ago, lastSync } from '../../state/reminder.ts';
import { isIOS } from '../../state/platform.ts';
import { AUTO_LOCK_MINUTES, type AutoLockMinutes } from '../../storage/settings.ts';
import { backupFileName, parseBackup } from '../../sync/backup.ts';
import { BottomSheet } from '../components/BottomSheet.tsx';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import { FieldCard } from '../components/FieldCard.tsx';
import { FileButton } from '../components/FileButton.tsx';
import { ErrorText, Screen, ScreenHeader } from '../components/Screen.tsx';
import { ThemeCard } from '../components/ThemeCard.tsx';
import { VersionCard } from '../components/VersionCard.tsx';
import { useVault } from '../context.ts';
import { count } from '../format.ts';
import { saveFile } from '../saveFile.ts';
import { ConfirmDelete } from '../sheets/ConfirmDelete.tsx';
import { ImportSheet, type ImportMode } from '../sheets/ImportSheet.tsx';
import { OptionsSheet } from '../sheets/OptionsSheet.tsx';
import { SyncSheet } from '../sheets/SyncSheet.tsx';
import { useDesktop } from '../useDesktop.ts';
import styles from './Sync.module.css';

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

function allProfiles(n: number): string {
  if (n === 0) return 'No profiles yet';
  if (n === 1) return 'One profile';
  return `All ${WORDS[n]?.toLowerCase() ?? String(n)} profiles`;
}

type Dialog =
  | { kind: 'autoLock' }
  | { kind: 'choose' }
  | { kind: 'sync'; device: PairedDevice }
  | { kind: 'remove'; device: PairedDevice }
  | { kind: 'import'; mode: ImportMode; text: string };

const autoLockLabel = (minutes: AutoLockMinutes) =>
  minutes === 0 ? 'Only when closed' : `After ${count(minutes, 'minute')}`;

const synced = (at: number | undefined) =>
  at === undefined ? 'Not synced yet' : `Synced ${ago(at)}`;

export function Settings({
  profileCount,
  part = 'sync',
}: {
  profileCount: number;
  /** What a desktop shows. A phone shows everything. */
  part?: 'sync' | 'device' | undefined;
}) {
  const desktop = useDesktop();
  const showSync = !desktop || part === 'sync';
  const showDevice = !desktop || part === 'device';
  const vault = useVault();
  const { repo, open, back, lock, refresh, autoLock, setAutoLock } = vault;
  const [dialog, setDialog] = useState<Dialog>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const devices = repo.listPairedDevices();
  const latest = lastSync(devices);
  const latestName = devices.find((d) => d.lastSyncAt === latest)?.name;
  const close = () => {
    setDialog(undefined);
  };

  function say(message: string, problem = '') {
    setNotice(message);
    setError(problem);
  }

  async function exportFile() {
    say('');
    try {
      const saved = await saveFile(backupFileName(), await repo.exportBackup());
      if (saved) vault.markExported();
    } catch (problem) {
      say('', problem instanceof Error ? problem.message : 'The export did not work.');
    }
  }

  function chosen(mode: ImportMode, text: string) {
    say('');
    try {
      parseBackup(text);
      setDialog({ kind: 'import', mode, text });
    } catch (problem) {
      say('', problem instanceof Error ? problem.message : 'That file could not be read.');
    }
  }

  const choose = (mode: ImportMode) => (
    <FileButton
      label="Choose"
      variant="muted"
      onText={(text) => {
        chosen(mode, text);
      }}
      onError={(message) => {
        say('', message);
      }}
    />
  );

  return (
    <Screen
      layout="split"
      side={
        <ScreenHeader
          label={showSync ? allProfiles(profileCount) : 'This device'}
          title={showSync ? 'Sync and backup' : 'Settings'}
          action={<Button onClick={back}>Done</Button>}
        />
      }
      footer={
        showDevice && (
          <>
            <FieldCard
              label="Auto-lock"
              actions={
                <Button
                  variant="muted"
                  onClick={() => {
                    setDialog({ kind: 'autoLock' });
                  }}
                >
                  Change
                </Button>
              }
            >
              {autoLockLabel(autoLock)}
            </FieldCard>
            <Button
              variant="strong"
              block
              onClick={() => {
                lock();
              }}
            >
              Lock now
            </Button>
          </>
        )
      }
    >
      {showSync && (
        <>
          <Card className={styles.panel}>
            {devices.length === 0 ? (
              <>
                <h2 className={styles.heading}>No device paired</h2>
                <Button
                  variant="primary"
                  block
                  onClick={() => {
                    open({ screen: 'pair' });
                  }}
                >
                  Pair a device
                </Button>
              </>
            ) : (
              <>
                <h2 className={styles.heading}>
                  {latest === undefined
                    ? 'Not synced yet'
                    : `Last synced: ${ago(latest)} · with your ${latestName ?? 'other device'}`}
                </h2>
                <Button
                  variant="primary"
                  block
                  onClick={() => {
                    const [only] = devices;
                    if (devices.length === 1 && only) setDialog({ kind: 'sync', device: only });
                    else setDialog({ kind: 'choose' });
                  }}
                >
                  Sync now
                </Button>
                <p>On the same Wi-Fi, tap Sync on both devices.</p>
              </>
            )}
          </Card>

          {devices.length > 0 && (
            <>
              <Card className={styles.devices}>
                {devices.map((device) => (
                  <div key={device.id} className={styles.device}>
                    <p>
                      <strong>Your {device.name}</strong>
                      <br />
                      <span className={styles.muted}>{synced(device.lastSyncAt)}</span>
                    </p>
                    <Button
                      variant="dangerSoft"
                      onClick={() => {
                        setDialog({ kind: 'remove', device });
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </Card>
              <Button
                block
                onClick={() => {
                  open({ screen: 'pair' });
                }}
              >
                Pair another device
              </Button>
            </>
          )}

          <Card className={styles.panel}>
            <h2 className={styles.heading}>
              {vault.lastExportAt === undefined
                ? 'Never exported'
                : `Last export: ${ago(vault.lastExportAt)}`}
            </h2>
            <Button variant="strong" block onClick={() => void exportFile()}>
              Export encrypted file
            </Button>
            <p>
              {isIOS
                ? 'Save to On My iPhone, send with LocalSend. Not iCloud Drive.'
                : 'Keep it on a USB drive, or send it with LocalSend. Not OneDrive.'}
            </p>
          </Card>
          {notice && <p role="status">{notice}</p>}
          {error && <ErrorText>{error}</ErrorText>}
          <FieldCard label="Merge from file" actions={choose('merge')}>
            Newest copy wins
          </FieldCard>
          <FieldCard label="Replace from file" tone="danger" actions={choose('replace')}>
            Erases this vault first
          </FieldCard>
        </>
      )}
      {showDevice && (
        <>
          <ThemeCard />
          <VersionCard />
        </>
      )}

      {dialog?.kind === 'autoLock' && (
        <OptionsSheet
          title="Auto-lock"
          subtitle="Counted from when you last used the app. Closing it always locks."
          options={AUTO_LOCK_MINUTES.map((minutes) => ({
            value: minutes,
            label: autoLockLabel(minutes),
            ...(minutes === 0 && { detail: 'Stays open until you lock it or close the tab' }),
          }))}
          selected={autoLock}
          onSelect={setAutoLock}
          onClose={close}
        />
      )}
      {dialog?.kind === 'choose' && (
        <BottomSheet title="Sync with" subtitle="Tap Sync there too." onClose={close}>
          {devices.map((device) => (
            <Button
              key={device.id}
              block
              onClick={() => {
                setDialog({ kind: 'sync', device });
              }}
            >
              Your {device.name} · {synced(device.lastSyncAt)}
            </Button>
          ))}
          <Button block onClick={close}>
            Cancel
          </Button>
        </BottomSheet>
      )}
      {dialog?.kind === 'sync' && <SyncSheet device={dialog.device} onClose={close} />}
      {dialog?.kind === 'remove' && (
        <ConfirmDelete
          title={`Remove your ${dialog.device.name}?`}
          subtitle="It can’t sync with this device until you pair them again."
          confirm="Remove device"
          remove={async () => {
            await repo.removePairedDevice(dialog.device.id);
            refresh();
          }}
          onClose={close}
        />
      )}
      {dialog?.kind === 'import' && (
        <ImportSheet
          mode={dialog.mode}
          text={dialog.text}
          onClose={close}
          onDone={(message) => {
            close();
            say(message);
          }}
        />
      )}
    </Screen>
  );
}
