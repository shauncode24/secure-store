import styles from './App.module.css';

/** Placeholder shell for Phase 0. The real screens arrive in Phase 3. */
export function App() {
  return (
    <main className={styles.screen}>
      <p className={styles.label}>Phase 0</p>
      <h1 className={styles.title}>Secure Store</h1>
      <div className={styles.card}>
        <p>Project setup is done. The crypto core comes next.</p>
      </div>
    </main>
  );
}
