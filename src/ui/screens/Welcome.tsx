// The first choice on a device with no vault.
import { isIOS } from '../../state/platform.ts';
import { Button } from '../components/Button.tsx';
import { Intro, Screen } from '../components/Screen.tsx';
import { Dial } from './Dial.tsx';

interface Props {
  onCreate: () => void;
  onJoin: () => void;
  onRestore: () => void;
}

export function Welcome({ onCreate, onJoin, onRestore }: Props) {
  return (
    <Screen
      footer={
        <>
          <Button variant="primary" block onClick={onCreate}>
            Create a new vault
          </Button>
          <Button block onClick={onJoin}>
            {isIOS ? 'Set up from my laptop' : 'Set up from my phone'}
          </Button>
          <Button block onClick={onRestore}>
            Restore from a backup file
          </Button>
        </>
      }
    >
      <Dial />
      <Intro title="Set up your vault">
        <p>Start fresh, or bring the one you already have.</p>
      </Intro>
    </Screen>
  );
}
