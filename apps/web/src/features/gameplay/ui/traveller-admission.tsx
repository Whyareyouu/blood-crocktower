import { travelerRoles } from "@/entities/role";
import type { TravellerApplication } from "@/shared/api";
import { Button, Heading4, Input, Select } from "@/shared/ui";
import type { SubmitEvent } from "react";
import { Send } from "../model/types";
export function TravellerAdmission({ request, send, disabled }: {
    request: TravellerApplication;
    send: Send;
    disabled: boolean;
}) {
    function handleAdmitTraveler(event: SubmitEvent<HTMLFormElement>) { event.preventDefault(); const data = new FormData(event.currentTarget); send({ kind: "admit_traveler", playerId: request.user.id, role: String(data.get("role")), yes: data.get("evil") === "on" }); }
    return (<form onSubmit={handleAdmitTraveler}><Heading4>{request.user.login}</Heading4><label>Публичная роль<Select name="role" disabled={disabled} required>{travelerRoles.map((r) => <option value={r.id} key={r.id}>{r.nameRu}</option>)}</Select></label><label className="check"><Input type="checkbox" name="evil" disabled={disabled}/>Злая сторона (секретно)</label><Button disabled={disabled}>Принять {request.user.login}</Button></form>);
}
