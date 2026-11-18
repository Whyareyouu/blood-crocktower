import styles from './style.module.css';
import { Title } from '@shared/ui';
import { Anchor, Link, Text } from '@shared/ui';
import { mechanics } from '../../lib/constants';
import { RoleCatalog } from '../role-catalog';
const RulesReference = () => {
  return (
    <main className={styles.elementmain}>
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
        {mechanics.map(([title, text, source]) => (
          <details key={title}>
            <summary className={styles.elementsummary}>{title}</summary>
            <Text>{text}</Text>
            <Text>
              <Anchor
                href={`https://wiki.bloodontheclocktower.com/${source}`}
                target="_blank"
                rel="noreferrer"
              >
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
export default RulesReference;
