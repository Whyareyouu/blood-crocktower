import type { ChangeEvent } from 'react';
import { useClientState } from '@shared/model';
import { Button, Input, Text, Title } from '@shared/ui';
import { terms } from '../../lib/terms';

export const Glossary = () => {
  const [search, setSearch] = useClientState('');

  const handleSearch = (event: ChangeEvent<HTMLInputElement>) => setSearch(event.target.value);

  const handleReset = () => setSearch('');

  const filtered = terms.filter((term) =>
    term.join(' ').toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')),
  );

  return (
    <section className="space-y-5" aria-labelledby="glossary-title">
      <Title as="h2" id="glossary-title">
        Словарь
      </Title>
      <label className="grid gap-2">
        Найти термин
        <Input
          type="search"
          value={search}
          onChange={handleSearch}
          placeholder="Посмертный голос"
        />
      </label>
      <Text role="status" className="text-sm text-muted-foreground">
        Найдено: {filtered.length}
      </Text>
      <dl className="space-y-5">
        {filtered.map(([term, description]) => (
          <div key={term}>
            <dt className="font-semibold">{term}</dt>
            <dd className="ms-0 mt-2 text-muted-foreground">{description}</dd>
          </div>
        ))}
      </dl>
      {!filtered.length && (
        <>
          <Text>Такого термина пока нет. Измените запрос или сбросьте поиск.</Text>
          <Button type="button" variant="outline" onClick={handleReset}>
            Сбросить поиск
          </Button>
        </>
      )}
    </section>
  );
};
