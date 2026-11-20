'use client';

import Image from 'next/image';
import type { UserProfile } from '@shared/api';
import {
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
import { Settings } from 'lucide-react';
import { useProfileEditor } from '../../model/use-profile-editor';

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
      <Text role="status" className="sr-only">
        {success}
      </Text>
      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogTrigger
          render={<Button type="button" variant="outline" aria-label="Редактировать профиль" />}
        >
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
              {photo && (
                <Image
                  src={photo}
                  width={80}
                  height={80}
                  unoptimized
                  className="size-20 rounded-full object-cover"
                  alt="Фотография профиля"
                />
              )}
              <Button
                type="button"
                variant="ghost"
                onClick={handleRemovePhoto}
                disabled={saving || preparing || !photo}
              >
                Удалить фото
              </Button>
            </div>
            <Field>
              <FieldLabel htmlFor="profile-photo">Фотография</FieldLabel>
              <Input
                id="profile-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhoto}
                disabled={saving}
                aria-describedby="photo-help"
              />
              <FieldDescription id="photo-help">
                JPG, PNG или WebP до 5 МБ. Фото будет уменьшено до 512×512.
              </FieldDescription>
            </Field>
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
