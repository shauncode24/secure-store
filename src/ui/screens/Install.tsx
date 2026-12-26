import { Card } from '../components/Card.tsx';
import { Intro, Screen } from '../components/Screen.tsx';
import styles from './Onboarding.module.css';

const STEPS = ['Tap Share in Safari', 'Choose Add to Home Screen', 'Open the new icon'];

export function Install() {
  return (
    <Screen
      footer={
        <>
          <ol className={styles.steps}>
            {STEPS.map((step, i) => (
              <li key={step}>
                <Card className={styles.step}>
                  <span className={styles.number}>{i + 1}</span>
                  {step}
                </Card>
              </li>
            ))}
          </ol>
          <p className={styles.after}>Vault setup unlocks after that.</p>
        </>
      }
    >
      <Intro title="Add to your Home Screen">
        <p>A Safari tab can forget your data. The installed app keeps it.</p>
      </Intro>
    </Screen>
  );
}
