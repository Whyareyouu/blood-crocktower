import { Button, Heading1, Heading2, Link, Text } from "@/shared/ui";
import AccountWorkspace from "./account-workspace";
import { isAPIReady } from "@/shared/api/server";
export default async function Home() {
    const ready = await isAPIReady();
    return (<main>
      <Text className="eyebrow">Вранский Лес · Добро пожаловать</Text>
      <Heading1>Кровь на часовой башне</Heading1>
      <Text className="intro">Каждая история начинается до первого удара часов.</Text>
      <Text><Link href="/rules">Справочник всех 99 персонажей и механик</Link></Text>
      <AccountWorkspace />
      <section aria-labelledby="status-title">
        <Heading2 id="status-title">Состояние приложения</Heading2>
        <Text>После входа доступны комнаты, общение и ручные партии трёх сценариев базовой коробки с отдельным Рассказчиком.</Text>
        <Text className="status"><span aria-hidden="true">{ready ? "●" : "○"}</span> {ready ? "API и база данных готовы" : "API или база данных пока недоступны"}</Text>
        <form action="/" method="get">
          <Button type="submit">Обновить состояние <span aria-hidden="true">↗</span></Button>
        </form>
      </section>
      <footer>Next.js · Go · PostgreSQL</footer>
    </main>);
}
