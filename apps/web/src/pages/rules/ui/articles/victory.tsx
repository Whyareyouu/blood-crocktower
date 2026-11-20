import {
  Title,
  Text,
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@shared/ui';

export const Victory = () => (
  <section id="victory" aria-labelledby="victory-title" className="space-y-5">
    <Text className="my-3 text-sm font-semibold text-link">За что борются стороны</Text>
    <Title id="victory-title" as="h2" variant="section" className="mb-4 font-heading text-2xl">
      Когда побеждает Демон
    </Title>
    <Text className="my-3 text-[length:var(--text-lead)] text-muted-foreground">
      Базовая цель зла — сохранить хотя бы одного живого Демона до момента, когда в городе останется
      не больше двух обычных живых игроков.{' '}
    </Text>
    <div className="flex items-center gap-6 rounded-xl bg-secondary p-5">
      <span className="font-heading text-[length:var(--text-xl)] tabular-nums">2</span>{' '}
      <div>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Двое живых. Демон среди них.
        </Title>
        <Text className="my-3">
          Игра завершается победой злой стороны, если специальная способность не меняет исход.{' '}
        </Text>
      </div>
    </div>
    <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
      Кого считают живыми
    </Title>
    <Text className="my-3">
      Считаются все обычные живые игроки любой стороны: Горожане, Чужаки, Приспешники и Демоны.
      Рассказчик, зрители, погибшие и Странники в этот подсчёт не входят. Учитывается настоящее
      игровое состояние, а не только публичная отметка: например, Зомбул может выглядеть мёртвым,
      оставаясь живым.{' '}
    </Text>
    <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
      Демону не нужен паритет сторон
    </Title>
    <Text className="my-3">
      Количество добрых и злых само по себе не определяет победу. Два злых и два добрых — ещё не
      победа зла. А живой Демон и один добрый — уже базовая победа зла: всего осталось двое.{' '}
    </Text>
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Text className="my-3 text-sm font-semibold text-link">Игра продолжается</Text>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Демон + два Горожанина
        </Title>
        <Text className="my-3">
          Осталось трое. Город ещё может казнить Демона. Если день закончится без его смерти,
          следующая ночная смерть может принести победу злу.{' '}
        </Text>
      </div>
      <div>
        <Text className="my-3 text-sm font-semibold text-link">Зло побеждает</Text>
        <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
          Демон + один Горожанин
        </Title>
        <Text className="my-3">
          Осталось двое обычных живых. Не нужно ждать следующего дня или казнить второго игрока,
          если нет особого условия.{' '}
        </Text>
      </div>
    </div>
    <Title as="h3" variant="subsection" className="mb-2 mt-6 font-semibold">
      Если Демон погиб
    </Title>
    <Text className="my-3">
      Когда после разрешения последствий не осталось живых Демонов, обычно побеждает добро — даже
      если живые Приспешники ещё есть. Если последняя смерть одновременно оставила двоих и убрала
      последнего Демона, базовая победа остаётся за добром.{' '}
    </Text>
    <Accordion>
      <AccordionItem>
        <AccordionTrigger>
          Какие способности могут изменить финал <span aria-hidden="true">+</span>{' '}
        </AccordionTrigger>
        <AccordionContent>
          <ul className="space-y-3 ps-5">
            <li>
              <strong>Бес и Блудница:</strong> роль Демона может перейти другому игроку. Смерть
              прежнего Демона тогда ещё не завершает партию. У Блудницы проверяется, было ли хотя бы
              пять обычных живых до смерти Демона.{' '}
            </li>
            <li>
              <strong>Кукловод:</strong> после казни Демона, которая должна завершить игру, партия
              может продолжиться ещё один день.{' '}
            </li>
            <li>
              <strong>Злой близнец:</strong> пока оба близнеца живы, добро не может победить; казнь
              доброго близнеца даёт победу злу.{' '}
            </li>
            <li>
              <strong>Святой и Мэр:</strong> могут завершить игру по собственным условиям, раньше
              обычного финала.{' '}
            </li>
          </ul>
          <Text className="my-3">
            Это примеры. Сверяйтесь с текстом действующей способности: она имеет приоритет над общим
            правилом.{' '}
          </Text>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
    <div className="rounded-lg bg-muted p-4">
      <Text className="my-3">
        <strong>Побеждает вся сторона.</strong> Погибший Приспешник выигрывает вместе со злом, а
        погибший Горожанин — с добром. При смене стороны важна итоговая сторона игрока.{' '}
      </Text>
    </div>
  </section>
);
