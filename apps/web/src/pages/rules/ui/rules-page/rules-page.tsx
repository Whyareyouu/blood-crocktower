'use client';

import { useEffect, useRef } from 'react';
import type { ChangeEvent } from 'react';
import { useClientState } from '@shared/model';
import {
  Title,
  Select,
  Anchor,
  Card,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Text,
} from '@shared/ui';
import { CatalogProvider } from '@entities/role';
import { RoleCatalog } from '../role-catalog';
import { Introduction } from '../articles/intro';
import { GameFlow } from '../articles/flow';
import { Victory } from '../articles/victory';
import { Voting } from '../articles/voting';
import { AfterDeath } from '../articles/death';
import { Conduct } from '../articles/conduct';
import { Characters } from '../articles/characters';
import { Glossary } from '../glossary/glossary';

const sections = [
  ['intro', 'Знакомство с игрой'],
  ['flow', 'Как проходит игра'],
  ['victory', 'Условия победы'],
  ['voting', 'Номинации и голосование'],
  ['death', 'Жизнь после смерти'],
  ['characters', 'Персонажи и сценарии'],
  ['conduct', 'Общение и честная игра'],
  ['glossary', 'Словарь'],
];

const RulesReference = () => {
  const [section, setSection] = useClientState('intro');
  const content = useRef<HTMLDivElement>(null);

  const handleSection = (value: unknown) => {
    setSection(String(value));
    window.history.replaceState(null, '', `#${String(value)}`);
    requestAnimationFrame(() => content.current?.focus());
  };

  const handleMobileSection = (event: ChangeEvent<HTMLSelectElement>) =>
    handleSection(event.target.value);

  useEffect(() => {
    const update = () => {
      const id = window.location.hash.slice(1);
      if (sections.some(([key]) => key === id)) setSection(id);
    };

    update();
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, [setSection]);

  return (
    <main
      className="mx-auto max-w-(--content-max-width) px-4 py-8 md:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <div className="mb-8 flex flex-wrap items-baseline gap-4">
        <Title as="h1" variant="main" className="my-0">
          Правила игры
        </Title>
        <Text className="m-0 text-sm text-muted-foreground">
          Всё, что нужно знать перед первой партией
        </Text>
      </div>
      <Tabs
        value={section}
        onValueChange={handleSection}
        orientation="vertical"
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)_minmax(0,1fr)]"
      >
        <aside className="min-w-0">
          <Text className="text-sm text-muted-foreground">Содержание</Text>
          <label className="grid gap-2 lg:hidden">
            Выбрать раздел
            <Select value={section} onChange={handleMobileSection}>
              {sections.map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </Select>
          </label>
          <TabsList
            variant="line"
            aria-label="Разделы правил"
            className="hidden h-auto w-full items-stretch gap-1 bg-transparent lg:flex"
          >
            {sections.map(([id, title]) => (
              <TabsTrigger
                key={id}
                value={id}
                className="min-h-11 w-full flex-none basis-auto justify-start rounded-lg px-3 py-3 text-start text-sm whitespace-normal data-active:bg-secondary"
              >
                {title}
              </TabsTrigger>
            ))}
          </TabsList>
          <Anchor
            href="https://wiki.bloodontheclocktower.com/Rules_Explanation"
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-flex min-h-11 items-center text-sm"
          >
            Оригинальные правила ↗
          </Anchor>
        </aside>
        <div ref={content} tabIndex={-1} className="min-w-0 rounded-xl bg-card p-3 sm:p-5 md:p-8">
          <TabsContent value="intro">
            <Introduction />
          </TabsContent>
          <TabsContent value="flow">
            <GameFlow />
          </TabsContent>
          <TabsContent value="victory">
            <Victory />
          </TabsContent>
          <TabsContent value="voting">
            <Voting />
          </TabsContent>
          <TabsContent value="death">
            <AfterDeath />
          </TabsContent>
          <TabsContent value="characters">
            <Characters />
            <CatalogProvider>
              <RoleCatalog />
            </CatalogProvider>
          </TabsContent>
          <TabsContent value="conduct">
            <Conduct />
          </TabsContent>
          <TabsContent value="glossary">
            <Glossary />
          </TabsContent>
        </div>
        <aside className="hidden min-w-0 space-y-6 lg:block" aria-label="Памятка новичку">
          <Card className="gap-3 p-4">
            <Title as="h2" variant="subsection" className="m-0">
              Не нужно знать всех персонажей
            </Title>
            <Text className="m-0 text-sm text-muted-foreground">
              Начните с «Туч сгущаются». Прочитайте свою способность и задавайте вопросы
              Рассказчику.
            </Text>
          </Card>
          <Card className="gap-3 p-4">
            <Title as="h2" variant="subsection" className="m-0">
              Помните
            </Title>
            <Text className="m-0 text-sm text-muted-foreground">
              Смерть не выводит из игры. Обсуждайте события и берегите посмертный голос.
            </Text>
          </Card>
        </aside>
      </Tabs>
    </main>
  );
};

export default RulesReference;
