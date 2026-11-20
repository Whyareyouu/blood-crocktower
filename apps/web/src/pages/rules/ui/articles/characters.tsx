import { Title, Text } from '@shared/ui';

export const Characters = () => (
  <section id="characters" aria-labelledby="characters-title" className="space-y-5">
    <Text className="my-3 text-sm font-semibold text-link">У каждой роли — своя способность</Text>
    <Title id="characters-title" as="h2" variant="section" className="mb-4 font-heading text-2xl">
      Персонажи и сценарии
    </Title>
    <Text className="my-3 text-[length:var(--text-lead)] text-muted-foreground">
      Сценарий определяет, какие персонажи могут встретиться в партии. Все их способности доступны
      для изучения; кто кем играет — секрет.{' '}
    </Text>
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Горожане
        </Title>
        <Text className="my-3">Добрые персонажи с полезными для города способностями.</Text>
      </div>
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Чужаки
        </Title>
        <Text className="my-3">Добрые персонажи, чьи способности усложняют жизнь городу.</Text>
      </div>
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Приспешники
        </Title>
        <Text className="my-3">Злые помощники Демона: мешают расследованию и защищают его.</Text>
      </div>
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Демон
        </Title>
        <Text className="my-3">
          Главная угроза города. Обычно убивает ночью и скрывает свою роль.
        </Text>
      </div>
    </div>
    <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
      Три сценария базовой коробки
    </Title>
    <div className="flex flex-wrap items-center gap-4 rounded-lg bg-muted p-4">
      <span>01</span>{' '}
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Тучи сгущаются
        </Title>
        <Text className="my-3">
          Начните здесь: понятные способности и много информации для расследования. От 5
          игроков.{' '}
        </Text>
      </div>
      <span className="rounded-lg bg-secondary px-3 py-2 text-sm">Для новичков</span>{' '}
    </div>
    <div className="flex flex-wrap items-center gap-4 rounded-lg bg-muted p-4">
      <span>02</span>{' '}
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Кровавая луна
        </Title>
        <Text className="my-3">
          Защита, смерти и их причины. Не каждая казнь заканчивается смертью. От 7 игроков.{' '}
        </Text>
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-4 rounded-lg bg-muted p-4">
      <span>03</span>{' '}
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Секты и Истерия
        </Title>
        <Text className="my-3">Ложная информация, смена ролей и помешательство. От 7 игроков.</Text>
      </div>
    </div>
  </section>
);
