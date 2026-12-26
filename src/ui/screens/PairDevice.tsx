// Pairing from inside an unlocked vault.
import { useEffect } from 'react';
import { useVault } from '../context.ts';
import { PairFlow } from './PairFlow.tsx';

export function PairDevice() {
  const { repo, back, refresh, holdIdle } = useVault();
  useEffect(() => holdIdle(), [holdIdle]);
  return (
    <PairFlow
      deviceId={repo.deviceId}
      getBackup={() => repo.exportBackup()}
      onPaired={async (device) => {
        await repo.addPairedDevice(device);
        refresh();
      }}
      onClose={back}
    />
  );
}
