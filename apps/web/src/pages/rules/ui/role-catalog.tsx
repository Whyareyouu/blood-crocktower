"use client";
import { allRoles } from "@/entities/role";
import { Heading2, Input, Select, Text } from "@/shared/ui";
import type { ChangeEvent } from "react";
import { useState } from "react";
import { editions, teams } from "../lib/constants";
import { RoleCard } from "./role-card";
export function RoleCatalog() {
    const [search, setSearch] = useState("");
    const [edition, setEdition] = useState("");
    const [team, setTeam] = useState("");
    const needle = search.trim().toLocaleLowerCase("ru");
    const roles = allRoles.filter((role) => (!edition || role.edition === edition) && (!team || role.team === team) && `${role.nameRu} ${role.nameEn} ${role.abilityRu}`.toLocaleLowerCase("ru").includes(needle));
    function handleSearch(event: ChangeEvent<HTMLInputElement, HTMLInputElement>) { return setSearch(event.target.value); }
    function handleEdition(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) { return setEdition(event.target.value); }
    function handleTeam(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) { return setTeam(event.target.value); }
    return (<section aria-labelledby="roles-title"><Heading2 id="roles-title">Персонажи</Heading2><div className="filters"><label>Поиск по имени и способности<Input value={search} onChange={handleSearch}/></label><label>Сценарий<Select value={edition} onChange={handleEdition}><option value="">Все сценарии</option>{Object.entries(editions).map(([id, name]) => <option value={id} key={id}>{name}</option>)}</Select></label><label>Тип персонажа<Select value={team} onChange={handleTeam}><option value="">Все типы</option>{Object.entries(teams).map(([id, name]) => <option value={id} key={id}>{name}</option>)}</Select></label></div><Text role="status">Найдено: {roles.length} из {allRoles.length}</Text>
      {roles.map((role) => <RoleCard key={role.id} role={role}/>)}
    </section>);
}
