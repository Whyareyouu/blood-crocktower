'use client';

import { useRef } from 'react';
import type { ChangeEvent } from 'react';
import type { UserProfile } from '@shared/api';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
  Form,
  Input,
  Select,
  Textarea,
  Text,
} from '@shared/ui';
import { Camera, Settings } from 'lucide-react';
import { useProfileEditor } from '../../model/use-profile-editor';

const AvatarPicker = ({
  name,
  photo,
  busy,
  onPick,
}: {
  name: string;
  photo?: string;
  busy: boolean;
  onPick: (file: File) => Promise<void>;
}) => {
  const input = useRef<HTMLInputElement>(null);

  const handleChoose = () => input.current?.click();

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (file) void onPick(file);
  };

  return (
    <div className="shrink-0">
      <Button
        type="button"
        variant="ghost"
        className="group relative size-24 rounded-full p-0"
        aria-label="Выбрать аватар"
        onClick={handleChoose}
        loading={busy}
      >
        <Avatar className="size-full">
          {photo && <AvatarImage src={photo} alt="" />}
          <AvatarFallback className="font-heading text-2xl" aria-hidden="true">
            {name.slice(0, 1).toLocaleUpperCase('ru')}
          </AvatarFallback>
        </Avatar>
        <span className="absolute right-0 bottom-0 grid size-8 place-items-center rounded-full border border-solid border-background bg-secondary text-secondary-foreground group-hover:bg-primary group-hover:text-primary-foreground">
          <Camera aria-hidden="true" />
        </span>
      </Button>
      <Input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleChange}
        disabled={busy}
        hidden
        className="hidden"
      />
    </div>
  );
};

export const ProfileEditor = ({ profile }: { profile: UserProfile }) => {
  const {
    open,
    error,
    success,
    preparing,
    methods,
    saving,
    handleOpen,
    handleCancel,
    handleRemovePhoto,
    handlePhoto,
    handleSubmit,
    photo,
  } = useProfileEditor(profile);

  return (
    <>
      <AvatarPicker
        name={profile.displayName}
        photo={profile.avatarUrl}
        busy={saving || preparing}
        onPick={handlePhoto}
      />
      <Text role="status" className="sr-only">
        {success}
      </Text>
      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogTrigger render={<Button type="button" variant="outline" className="order-2" />}>
          <Settings aria-hidden="true" />
          Редактировать профиль
        </DialogTrigger>
        <DialogContent aria-busy={saving || preparing}>
          <DialogHeader>
            <DialogTitle>Редактировать профиль</DialogTitle>
            <DialogDescription>
              Имя и описание в кабинете. Логин для входа остаётся прежним.
            </DialogDescription>
          </DialogHeader>
          <Form methods={methods} onSubmit={handleSubmit} className="grid gap-5">
            <div className="flex flex-wrap items-center gap-4">
              <AvatarPicker
                name={profile.displayName}
                photo={photo}
                busy={saving || preparing}
                onPick={handlePhoto}
              />
              <Button
                type="button"
                variant="ghost"
                onClick={handleRemovePhoto}
                disabled={saving || preparing || !photo}
              >
                Удалить фото
              </Button>
            </div>
            <FieldDescription>
              JPG, PNG или WebP до 5 МБ. Фото будет уменьшено до 512×512.
            </FieldDescription>
            <Field>
              <FieldLabel htmlFor="profile-name">Имя</FieldLabel>
              <Input
                id="profile-name"
                name="displayName"
                required
                minLength={2}
                maxLength={32}
                autoComplete="nickname"
                disabled={saving}
                aria-invalid={!!methods.formState.errors.displayName}
                aria-describedby={
                  methods.formState.errors.displayName ? 'profile-name-error' : undefined
                }
              />
              <FieldError id="profile-name-error" errors={[methods.formState.errors.displayName]} />
            </Field>
            <Field>
              <FieldLabel htmlFor="profile-gender">Пол персонажа</FieldLabel>
              <Select id="profile-gender" name="characterGender" disabled={saving}>
                <option value="unspecified">Не указан</option>
                <option value="female">Женский</option>
                <option value="male">Мужской</option>
              </Select>
              <FieldDescription>
                Необязательное поле. На игровые правила и сторону не влияет.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="profile-description">О себе</FieldLabel>
              <Textarea
                id="profile-description"
                name="description"
                maxLength={300}
                rows={3}
                disabled={saving}
                aria-describedby="description-help"
              />
              <FieldDescription id="description-help">До 300 символов.</FieldDescription>
            </Field>
            <Text role="status" className="m-0 text-sm">
              {preparing ? 'Подготавливаем фотографию…' : ''}
            </Text>
            <Text role="alert" className="m-0 text-destructive">
              {error}
            </Text>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCancel} disabled={saving}>
                Отмена
              </Button>
              <Button type="submit" variant="default" loading={saving} disabled={preparing}>
                {saving ? 'Сохраняем…' : 'Сохранить изменения'}
              </Button>
            </DialogFooter>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
};
