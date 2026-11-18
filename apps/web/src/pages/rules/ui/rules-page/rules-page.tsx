'use client';

import styles from './style.module.css';
import { Title } from '@shared/ui';
import { Anchor, Link, Text } from '@shared/ui';
import { CatalogProvider, useRoleCatalog } from '@entities/role';
import { RoleCatalog } from '../role-catalog';

const RulesContent = () => {
  const { mechanics } = useRoleCatalog();

  return (
    <main className={styles.elementmain} id="main-content" tabIndex={-1}>
      <Text>
        <Link href="/">← К игре</Link>
      </Text>
      <Title as="h1" variant="main">
        Справочник базовой коробки
      </Title>
      <Text>
        99 персонажей: три сценария, 15 Странников и 12 Сказочников. Русские названия — рабочие
        переводы проекта; у каждой карточки есть ссылка на первоисточник.
      </Text>
      <section className={styles.elementsection} aria-labelledby="mechanics-title">
        <Title as="h2" variant="section" id="mechanics-title">
          Общие механики
        </Title>
        {mechanics.map(({ title, text, url }) => (
          <details key={title}>
            <summary className={styles.elementsummary}>{title}</summary>
            <Text>{text}</Text>
            <Text>
              <Anchor href={url} target="_blank" rel="noreferrer">
                Официальные правила
              </Anchor>
            </Text>
          </details>
        ))}
      </section>
      <RoleCatalog />
    </main>
  );
};

const RulesReference = () => (
  <CatalogProvider>
    <RulesContent />
  </CatalogProvider>
);

export default RulesReference;
