import { Anchor, Heading1, Heading2, Link, Text } from "@/shared/ui";
import { mechanics } from "../lib/constants";
import { RoleCatalog } from "./role-catalog";
export default function RulesReference() {
    return <main><Text><Link href="/">← К игре</Link></Text><Heading1>Справочник базовой коробки</Heading1><Text>99 персонажей: три сценария, 15 Странников и 12 Сказочников. Русские названия — рабочие переводы проекта; у каждой карточки есть ссылка на первоисточник.</Text>
    <section aria-labelledby="mechanics-title"><Heading2 id="mechanics-title">Общие механики</Heading2>{mechanics.map(([title, text, source]) => <details key={title}><summary>{title}</summary><Text>{text}</Text><Text><Anchor href={`https://wiki.bloodontheclocktower.com/${source}`} target="_blank" rel="noreferrer">Официальные правила</Anchor></Text></details>)}</section>
    <RoleCatalog />
  </main>;
}
