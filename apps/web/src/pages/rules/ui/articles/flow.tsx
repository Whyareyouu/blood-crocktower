import { Title, Text } from '@shared/ui';

export const GameFlow = () => (
  <section id="flow" aria-labelledby="flow-title" className="space-y-5">
    <Text className="my-3 text-sm font-semibold text-link">От первой ночи до финала</Text>
    <Title id="flow-title" as="h2" variant="section" className="mb-4 font-heading text-2xl">
      Как проходит игра
    </Title>
    <Text className="my-3 text-[length:var(--text-lead)] text-muted-foreground">
      Узнайте свою роль, собирайте сведения и обсуждайте их с городом. Дни и ночи повторяются до
      победы одной из сторон.{' '}
    </Text>
    <ol className="space-y-5 ps-6">
      <li>
        <span>1</span>{' '}
        <div>
          <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
            Случайная роль и место
          </Title>
          <Text className="my-3">
            После старта сервер случайно назначит персонажа и место. Откройте «Роль и способность»:
            сведения доступны только вам и, в режиме с человеком, Рассказчику.{' '}
          </Text>
        </div>
      </li>
      <li>
        <span>2</span>{' '}
        <div>
          <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
            Ночь: время способностей
          </Title>
          <Text className="my-3">
            Дождитесь личного запроса. Если способность требует выбора, выберите цель и подтвердите
            действие. Полученная информация остаётся приватной, пока вы сами ею не поделитесь.{' '}
          </Text>
        </div>
      </li>
      <li>
        <span>3</span>{' '}
        <div>
          <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
            День: время разговоров
          </Title>
          <Text className="my-3">
            Обсуждайте ночные события в общем чате и общайтесь лично. Можно рассказать о своей роли,
            скрыть её или блефовать. Сверяйте версии: не вся информация бывает верной.{' '}
          </Text>
        </div>
      </li>
      <li>
        <span>4</span>{' '}
        <div>
          <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
            Номинации, голосование и казнь
          </Title>
          <Text className="my-3">
            Выдвиньте подозреваемого, затем отдайте голос одному из кандидатов. По итогам круга
            возможна одна казнь. Затем снова наступает ночь.{' '}
          </Text>
        </div>
      </li>
    </ol>
    <div className="rounded-lg bg-muted p-4">
      <Text className="my-3">
        <strong>Кто ведёт партию?</strong> Рассказчик знает роли и разрешает способности, но не
        играет за сторону. В автоматическом режиме события обрабатывает сервер; создатель-игрок не
        видит чужие роли и переписку.{' '}
      </Text>
    </div>
  </section>
);
