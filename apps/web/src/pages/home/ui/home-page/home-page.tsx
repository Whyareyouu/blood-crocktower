import type { AuthMode } from '@features/authentication';
import styles from './style.module.css';
import { Title } from '@shared/ui';
import { Link, Text } from '@shared/ui';
import AccountWorkspace from '../account-workspace';
import { isAPIReady } from '@shared/api/server';

const Home = async ({ mode = 'login' }: { mode?: AuthMode } = {}) => {
  const ready = await isAPIReady();
  return (
    <main className={styles.elementmain} id="main-content" tabIndex={-1}>
      <Text className={styles['eyebrow']}>Вранский Лес · Добро пожаловать</Text>
      <Title as="h1" variant="main">
        Кровь на часовой башне
      </Title>
      <Text className={styles['intro']}>Каждая история начинается до первого удара часов.</Text>
      <Text>
        <Link href="/rules">Справочник всех 99 персонажей и механик</Link>
      </Text>
      <AccountWorkspace mode={mode} />
      <section className={styles.elementsection} aria-labelledby="status-title">
        <Title as="h2" variant="section" id="status-title">
          Состояние приложения
        </Title>
        <Text>
          Соберите жителей Вранского Леса: три сценария базовой коробки, отдельный Рассказчик или
          программное ведение. Голосовое общение — в удобном вам приложении.
        </Text>
        <Text className={styles['status']}>
          <span aria-hidden="true">{ready ? '●' : '○'}</span>{' '}
          {ready ? 'API и база данных готовы' : 'API или база данных пока недоступны'}
        </Text>
        <Link href="/">
          Обновить состояние <span aria-hidden="true">↗</span>
        </Link>
      </section>
      <footer className={styles.elementfooter}>
        Храните свои тайны до последнего удара часов.
      </footer>
    </main>
  );
};

export default Home;
