'use client';

import type { SubmitEvent } from 'react';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Form,
  Input,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
  Textarea,
  Title,
} from '@shared/ui';

export const DesignSystemPage = () => {
  const [status, setStatus] = useClientState('');

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);

    setStatus(`Проверка формы завершена. Имя: ${values.get('nickname')}. Данные не отправлялись.`);
  };

  return (
    <main
      id="main-content"
      className="mx-auto box-border grid w-full max-w-(--content-max-width) gap-8 p-4 md:p-8"
    >
      <header>
        <Title as="h1" variant="main">
          Визуальная основа
        </Title>
        <Text>
          Компоненты shadcn/ui и токены приложения. Проверочные данные, без обращения к API.
        </Text>
      </header>
      <Tabs defaultValue="controls">
        <TabsList aria-label="Разделы визуальной основы">
          <TabsTrigger value="controls">Компоненты</TabsTrigger>
          <TabsTrigger value="type">Типографика и палитра</TabsTrigger>
          <TabsTrigger value="disabled" disabled>
            Недоступный раздел
          </TabsTrigger>
        </TabsList>
        <TabsContent value="controls" className="grid gap-8">
          <section
            className="grid gap-4 rounded-xl bg-card p-4 md:p-6"
            aria-labelledby="buttons-title"
          >
            <Title id="buttons-title">Кнопки и состояния</Title>
            <div className="flex flex-wrap items-center gap-4">
              <Button type="button" variant="default">
                Создать лобби
              </Button>
              <Button type="button" variant="outline">
                Назад
              </Button>
              <Button type="button" variant="secondary">
                Выбрать сценарий
              </Button>
              <Button type="button" variant="ghost">
                Подробнее
              </Button>
              <Button type="button" variant="link">
                Открыть правила
              </Button>
              <Button type="button" variant="destructive" disabled>
                Удалить комнату
              </Button>
              <Button type="button" variant="outline" disabled>
                Недоступно
              </Button>
              <Button type="button" variant="outline" loading>
                Сохранение…
              </Button>
              <Button type="button" variant="outline">
                Открыть комнату с очень длинным названием «Тайны старой часовой башни во Вранском
                Лесу»
              </Button>
            </div>
          </section>
          <section
            className="grid gap-4 rounded-xl bg-card p-4 md:p-6"
            aria-labelledby="fields-title"
          >
            <Title id="fields-title">Поля и проверка формы</Title>
            <Form onSubmit={handleSubmit} className="grid max-w-(--dialog-max-width) gap-6">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="nickname">Имя игрока</FieldLabel>
                  <Input
                    id="nickname"
                    name="nickname"
                    autoComplete="nickname"
                    defaultValue="Александра"
                    required
                    maxLength={80}
                    aria-describedby="nickname-hint"
                  />
                  <FieldDescription id="nickname-hint">
                    От 1 до 80 символов. Имя видно другим игрокам.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="scenario">Сценарий</FieldLabel>
                  <Select id="scenario" name="scenario">
                    <option>Беда над Вранским Лесом</option>
                    <option>Дурная луна</option>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="notes">Заметки</FieldLabel>
                  <Textarea
                    id="notes"
                    name="notes"
                    rows={3}
                    placeholder="Кого обсудить на городской площади"
                  />
                </Field>
                <Field data-invalid="true">
                  <FieldLabel htmlFor="invalid-name">Пример ошибки</FieldLabel>
                  <Input
                    id="invalid-name"
                    aria-invalid="true"
                    aria-describedby="invalid-name-error"
                    defaultValue=""
                  />
                  <FieldError id="invalid-name-error">Введите имя от 1 до 80 символов.</FieldError>
                </Field>
                <Field>
                  <FieldLabel htmlFor="disabled-name">Недоступное поле</FieldLabel>
                  <Input id="disabled-name" disabled defaultValue="Ожидаем подключения" />
                </Field>
              </FieldGroup>
              <Button type="submit" variant="default">
                Проверить форму
              </Button>
              <Text role="status">{status}</Text>
            </Form>
          </section>
          <section
            className="grid justify-items-start gap-4 rounded-xl bg-card p-4 md:p-6"
            aria-labelledby="dialog-title"
          >
            <Title id="dialog-title">Диалог</Title>
            <Dialog>
              <DialogTrigger render={<Button type="button" variant="outline" />}>
                Открыть диалог
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Настройки комнаты с длинным названием</DialogTitle>
                  <DialogDescription>
                    Проверка фокуса, клавиши Escape и возврата к кнопке открытия.
                  </DialogDescription>
                </DialogHeader>
                <Field>
                  <FieldLabel htmlFor="room-name">Название комнаты</FieldLabel>
                  <Input id="room-name" defaultValue="Тайны старой часовой башни" />
                </Field>
                <DialogFooter>
                  <DialogClose render={<Button type="button" variant="outline" />}>
                    Закрыть
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </section>
        </TabsContent>
        <TabsContent value="type" className="grid gap-6 rounded-xl bg-card p-4 md:p-6">
          <Title>Golos Text — интерфейс</Title>
          <Title variant="main">Cormorant Garamond — заголовки</Title>
          <Text className="max-w-(--text-measure)">
            Ёж, чай и тайны Вранского Леса. Кириллица, цифры 0123456789 и длинные русские подписи
            доступны без внешней загрузки шрифтов.
          </Text>
          <div className="flex flex-wrap gap-6">
            <Text className="text-(--good)">Добрая сторона · жетон добра</Text>
            <Text className="text-(--evil)">Злая сторона · жетон зла</Text>
            <Text className="text-destructive">Ошибка · повторите действие</Text>
          </div>
          <div className="rounded-xl bg-(--parchment) p-6 text-(--paper-ink)">
            <Title variant="section" className="text-inherit">
              Карточка роли
            </Title>
            <Text className="text-(--paper-muted)">
              Пергамент и чернила. Игровые роли на этой странице не используются.
            </Text>
          </div>
        </TabsContent>
      </Tabs>
    </main>
  );
};
