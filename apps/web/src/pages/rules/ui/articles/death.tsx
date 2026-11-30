import { Title, Text } from '@shared/ui';

export const AfterDeath = () => (
  <section id="death" aria-labelledby="death-title" className="space-y-5">
    <div>
      <Text className="my-3 text-sm font-semibold text-link">Смерть — ещё не конец</Text>
      <Title id="death-title" as="h2" variant="section" className="mb-4 font-heading text-2xl">
        Вы всё ещё в игре
      </Title>
      <Text className="my-3">Ваши догадки и последний голос могут спасти город.</Text>
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Продолжайте обсуждение
        </Title>
        <Text className="my-3">
          Говорите в общем чате, переписывайтесь лично, делитесь подозрениями. Роль после смерти не
          раскрывается публично.{' '}
        </Text>
      </div>
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Победа остаётся общей
        </Title>
        <Text className="my-3">
          Вы побеждаете или проигрываете со своей стороной, даже если не дожили до конца
          партии.{' '}
        </Text>
      </div>
    </div>
    <div className="rounded-lg bg-muted p-4">
      <Text className="my-3">
        <strong>Один посмертный голос на оставшуюся игру.</strong> Используйте его в окне выбранного
        кандидата. После расхода обсуждение остаётся доступным, но снова голосовать нельзя.{' '}
      </Text>
    </div>
    <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
      Что меняется после смерти
    </Title>
    <ul className="space-y-3 ps-5">
      <li>Больше нельзя номинировать игроков.</li>
      <li>Способность обычно перестаёт работать, если её текст не говорит обратного.</li>
      <li>Ночные смерти становятся публичными на рассвете.</li>
      <li>Воскрешение возвращает обычное участие в голосованиях.</li>
    </ul>
  </section>
);
