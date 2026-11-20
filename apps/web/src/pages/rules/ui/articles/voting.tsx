import { Title, Text } from '@shared/ui';

export const Voting = () => (
  <section id="voting" aria-labelledby="voting-title" className="space-y-5">
    <Text className="my-3 text-sm font-semibold text-link">Дневная фаза</Text>
    <Title id="voting-title" as="h2" variant="section" className="mb-4 font-heading text-2xl">
      Номинации и голосование
    </Title>
    <Text className="my-3 text-[length:var(--text-lead)] text-muted-foreground">
      Сначала город собирает кандидатов. Затем голосует за них по очереди — в порядке номеров
      мест.{' '}
    </Text>
    <ol className="space-y-5 ps-6">
      <li>
        <span>1</span>{' '}
        <div>
          <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
            Выдвиньте кандидата
          </Title>
          <Text className="my-3">
            Живой игрок может номинировать один раз за день. Каждый игрок может быть номинирован
            только один раз за день.{' '}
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
            После сбора номинаций кандидаты идут по номерам мест. В окне текущего кандидата голосуют
            все, у кого ещё есть право голоса.{' '}
          </Text>
        </div>
      </li>
      <li>
        <span>3</span>{' '}
        <div>
          <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
            Один голос — одному кандидату
          </Title>
          <Text className="my-3">
            Отдайте голос за выбранного игрока. После этого проголосовать за другого в этом круге
            нельзя. Можно воздержаться: голос сам никуда не перейдёт.{' '}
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
          место.{' '}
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
