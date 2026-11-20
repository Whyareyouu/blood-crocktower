import { Title, Text, Anchor } from '@shared/ui';

export const Introduction = () => (
  <section id="intro" aria-labelledby="intro-title" className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-secondary p-3 sm:p-6">
      <div className="min-w-0">
        <Text className="my-3 text-sm font-semibold text-link">Кровь на часовой башне</Text>
        <Title id="intro-title" as="h2" variant="section" className="mb-4 font-heading text-2xl">
          У каждого есть тайна.
          <br />У города — одна цель.
        </Title>
        <Text className="my-3">
          Найдите Демона, прежде чем
          <br /> город погрузится во тьму.{' '}
        </Text>
      </div>
      <svg
        viewBox="0 0 260 260"
        fill="none"
        aria-hidden="true"
        stroke="currentColor"
        strokeWidth="1.5"
        className="w-40 max-w-full shrink-0 text-link"
      >
        <circle cx="141" cy="115" r="86"></circle> <circle cx="141" cy="115" r="72"></circle>{' '}
        <path d="M141 16v17m0 164v17M42 115h17m164 0h17M71 45l12 12m116 116 12 12M71 185l12-12M199 57l12-12"></path>{' '}
        <path d="M12 236v-51l28-21 27 21v51m-55-51h55m-40 17v13m25-13v13M190 236v-43l23-19 24 19v43m-47-43h47m-34 12v12m21-12v12"></path>{' '}
        <path d="M102 236V107h71v129M96 107h83M111 98h53L138 29l-27 69ZM138 18v21M106 89h64M125 236v-37a13 13 0 0 1 26 0v37M101 178h73M116 164v-10m43 10v-10"></path>{' '}
        <circle cx="138" cy="131" r="17"></circle> <path d="M138 118v13l9 5M5 236h244"></path>{' '}
        <path d="m40 75 3-6 3 6-3 6-3-6Zm179-15 3-6 3 6-3 6-3-6ZM70 132h5m-2-2v5M203 145h7m-3-3v7"></path>{' '}
      </svg>
    </div>
    <div>
      <Title as="h2" variant="section" className="mb-4 font-heading text-2xl">
        Добро пожаловать в Рейвенсвуд
      </Title>
      <Text className="my-3">
        «Кровь на часовой башне» — игра на общение, дедукцию и блеф. Днём вы обсуждаете подозрения и
        выбираете, кого казнить. Ночью персонажи применяют способности, а Демон выбирает
        жертву.{' '}
      </Text>
    </div>
    <div>
      <span className="me-4 inline-block">5–15 игроков</span>
      <span className="me-4 inline-block">День сменяет ночь</span>
      <span>Все остаются в игре</span>{' '}
    </div>
    <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
      Две стороны. Разные цели.
    </Title>
    <div className="grid gap-4 sm:grid-cols-2">
      <article className="rounded-lg p-3 sm:p-5 bg-(--good-surface) text-(--good)">
        <Text className="my-3 text-sm font-semibold text-link">Добрая сторона</Text>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Найти и остановить Демона
        </Title>
        <Text className="my-3">
          Горожане и Чужаки собирают сведения, сопоставляют истории и ищут, кому можно
          доверять.{' '}
        </Text>
        <div className="mt-4 border-0 border-t border-solid border-current pt-3 font-semibold">
          Победа: нет живого Демона
        </div>
      </article>
      <article className="rounded-lg p-3 sm:p-5 bg-(--evil-surface) text-(--evil)">
        <Text className="my-3 text-sm font-semibold text-link">Злая сторона</Text>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Сохранить тайну Демона
        </Title>
        <Text className="my-3">
          Демон и Приспешники запутывают город, выдают себя за добрых и защищают свою команду.{' '}
        </Text>
        <div className="mt-4 border-0 border-t border-solid border-current pt-3 font-semibold">
          Победа: Демон жив, осталось двое
        </div>
      </article>
    </div>
    <Text className="my-3 text-sm text-muted-foreground">
      Это базовые условия победы. Способности персонажей могут их изменить; Странники не входят в
      подсчёт живых для победы зла.{' '}
    </Text>
    <Text className="my-3">
      <Anchor href="#victory">
        Подробнее об условиях победы <span aria-hidden="true">↗</span>
      </Anchor>{' '}
    </Text>
  </section>
);
