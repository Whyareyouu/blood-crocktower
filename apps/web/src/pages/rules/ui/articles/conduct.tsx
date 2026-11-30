import { Title, Text } from '@shared/ui';

export const Conduct = () => (
  <section id="conduct" aria-labelledby="conduct-title" className="space-y-5">
    <Text className="my-3 text-sm font-semibold text-link">Играйте хитро. Общайтесь бережно.</Text>
    <Title id="conduct-title" as="h2" variant="section" className="mb-4 font-heading text-2xl">
      Общение и честная игра
    </Title>
    <Text className="my-3 text-[length:var(--text-lead)] text-muted-foreground">
      Обман — часть партии. Уважение к людям за столом — основа хорошей игры.{' '}
    </Text>
    <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
      Блефовать можно
    </Title>
    <Text className="my-3">
      Вы можете скрывать роль, говорить неправду о своих сведениях и договариваться с другими
      игроками. Личные разговоры внутри игры разрешены.{' '}
    </Text>
    <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
      Подтверждать роль скриншотом нельзя
    </Title>
    <Text className="my-3">
      Не показывайте карточку роли, приватный ночной запрос или интерфейс аккаунта как
      доказательство. Убеждайте словами и игровыми событиями.{' '}
    </Text>
    <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
      Скрытая информация остаётся внутри партии
    </Title>
    <Text className="my-3">
      Не используйте подсказки зрителей, трансляции и чужие аккаунты. Зрители не должны передавать
      участникам сведения, которых те не могли получить в игре.{' '}
    </Text>
    <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
      Спорьте с версией, а не с человеком
    </Title>
    <Text className="my-3">
      Обсуждайте доводы, дайте другим высказаться. Оскорбления, травля и угрозы недопустимы.
      Договорённости об общении уточняйте до старта.{' '}
    </Text>
  </section>
);
