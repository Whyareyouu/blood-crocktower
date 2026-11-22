import { Title, Text } from '@shared/ui';

export const Voting = () => (
  <section id="voting" aria-labelledby="voting-title" className="space-y-5">
    <Text className="my-3 text-sm font-semibold text-link">Дневная фаза</Text>
    <Title id="voting-title" as="h2" variant="section" className="mb-4 font-heading text-2xl">
      Номинации и голосование
    </Title>
    <Text className="my-3 text-[length:var(--text-lead)] text-muted-foreground">
      Город выдвигает кандидатов во время дневного обсуждения. Затем голосует за них по порядку
      номеров мест.
    </Text>
    <ol className="space-y-5 ps-6">
      <li>
        <span>1</span>{' '}
        <div>
          <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
            Выдвиньте кандидата
          </Title>
          <Text className="my-3">
            Во время обсуждения живой игрок может выдвинуть одного кандидата, живого или мёртвого.
            Игрока можно номинировать один раз за день. Номера кандидатов появляются в центре стола.
          </Text>
        </div>
      </li>
      <li>
        <span>2</span>{' '}
        <div>
          <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
            Дождитесь окна своего кандидата
          </Title>
          <Text className="my-3">
            Когда обсуждение закончится, начнётся отсчёт в пять секунд. Затем у всех, кто ещё может
            голосовать, будет по пять секунд на каждого кандидата.
          </Text>
        </div>
      </li>
      <li>
        <span>3</span>{' '}
        <div>
          <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
            Голосуйте в окне каждого кандидата
          </Title>
          <Text className="my-3">
            Живой игрок может поддержать нескольких кандидатов, по одному голосу за каждого. У
            мёртвого игрока один посмертный голос на оставшуюся партию.
          </Text>
        </div>
      </li>
    </ol>
    <div className="space-y-4 rounded-xl bg-muted p-5">
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Пример: в городе 8 живых
        </Title>
        <span>Порог казни — 4 голоса</span>{' '}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="grid size-8 place-items-center rounded-full bg-secondary tabular-nums">
          1
        </span>
        <span>Алексей</span> <span>2 голоса</span>{' '}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="grid size-8 place-items-center rounded-full bg-secondary tabular-nums">
          4
        </span>
        <span>Лиса</span> <span>1 голос</span>{' '}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="grid size-8 place-items-center rounded-full bg-secondary tabular-nums">
          5
        </span>
        <span>Иван</span> <strong>5 голосов</strong>{' '}
      </div>
      <Text className="my-3">Иван набрал больше всех и достиг порога — он выбран для казни.</Text>
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Когда состоится казнь?
        </Title>
        <Text className="my-3">
          Нужны не меньше половины голосов от числа живых, с округлением вверх, и единоличное первое
          место. Казнь мёртвого игрока засчитывается как казнь дня.
        </Text>
      </div>
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          А если равенство?
        </Title>
        <Text className="my-3">
          При равенстве лидеров или недостижении порога казни не будет. Базово за день возможна одна
          казнь.{' '}
        </Text>
      </div>
    </div>
  </section>
);
