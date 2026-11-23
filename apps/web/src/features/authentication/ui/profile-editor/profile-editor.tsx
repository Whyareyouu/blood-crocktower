import type { UserProfile } from '@shared/api';
import { useRef, type ChangeEvent } from 'react';
import { useWatch } from 'react-hook-form';
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Moon, Pencil, Settings, X } from 'lucide-react';
import { useProfileEditor } from '../../model/use-profile-editor';

const AvatarPicker = ({
  photo,
  busy,
  onPick,
}: {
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
        className="group relative size-22 rounded-full p-0 [&_[data-slot=avatar-fallback]_svg]:size-10 [&_[data-avatar-pencil]_svg]:size-4"
        aria-label="Изменить фото профиля"
        aria-describedby="profile-photo-hint"
        onClick={handleChoose}
        loading={busy}
      >
        <Avatar className="size-full border border-solid border-input">
          {photo && <AvatarImage src={photo} alt="" />}
          <AvatarFallback className="bg-(--profile-avatar-surface) text-link">
            <Moon strokeWidth={1.5} aria-hidden="true" />
          </AvatarFallback>
        </Avatar>
        <span
          data-avatar-pencil=""
          className="absolute -end-2 -bottom-0.5 grid size-9 place-items-center rounded-full border border-solid border-input bg-secondary text-link group-hover:bg-muted"
        >
          <Pencil aria-hidden="true" />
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

const formRow =
  'grid gap-2 min-[701px]:grid-cols-[minmax(0,11.875rem)_minmax(0,1fr)] min-[701px]:items-start min-[701px]:gap-6';
const formLabel = 'font-normal min-[701px]:pt-3';
const formControl = 'min-h-12 bg-card px-4';
const settingsButton =
  'absolute end-4 top-4 size-11 bg-card text-muted-foreground hover:text-foreground min-[701px]:end-5 min-[701px]:top-5';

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
  const description = useWatch({ control: methods.control, name: 'description' });

  const nameError = methods.formState.errors.displayName;

  return (
    <>
      <Text role="status" className="sr-only">
        {success}
      </Text>
      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogTrigger
          render={<Button type="button" variant="outline" size="icon" className={settingsButton} />}
          aria-label="Редактировать профиль"
          title="Редактировать профиль"
        >
          <Settings aria-hidden="true" />
        </DialogTrigger>
        <DialogContent
          className="flex max-w-(--profile-dialog-width) flex-col gap-0 overflow-hidden border-input p-0 sm:p-0"
          overlayClassName="bg-(--account-dialog-overlay) backdrop-blur-sm"
          aria-busy={saving || preparing}
          showCloseButton={false}
        >
          <DialogHeader className="m-4 flex-row items-start justify-between gap-3 pt-0 min-[371px]:m-6 min-[701px]:m-8 min-[701px]:mb-6 sm:pe-0">
            <DialogTitle className="font-sans min-[701px]:text-[length:var(--space-7)]">
              Редактировать профиль
            </DialogTitle>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-11 rounded-full text-muted-foreground"
                />
              }
              aria-label="Закрыть редактирование"
              disabled={saving}
            >
              <X aria-hidden="true" />
            </DialogClose>
          </DialogHeader>
          <Form methods={methods} onSubmit={handleSubmit} className="flex min-h-0 flex-col">
            <div className="grid min-h-0 gap-5 overflow-y-auto overscroll-contain px-4 pb-6 min-[371px]:px-6 min-[701px]:gap-6 min-[701px]:px-8 min-[701px]:pb-8">
              <Field
                className={formRow + ' max-[700px]:grid-cols-2'}
                aria-labelledby="profile-photo-label"
              >
                <Text id="profile-photo-label" className="m-0 text-foreground min-[701px]:pt-3">
                  Фото профиля
                </Text>
                <div className="min-w-0 space-y-2">
                  <AvatarPicker photo={photo} busy={saving || preparing} onPick={handlePhoto} />
                  <FieldDescription id="profile-photo-hint">
                    JPG, PNG или WebP · до 5 МБ
                  </FieldDescription>
                  {photo && (
                    <Button
                      type="button"
                      variant="link"
                      onClick={handleRemovePhoto}
                      disabled={saving || preparing}
                    >
                      Удалить фото
                    </Button>
                  )}
                </div>
              </Field>
              <Field className={formRow}>
                <FieldLabel htmlFor="profile-name" className={formLabel}>
                  Имя пользователя
                </FieldLabel>
                <div className="min-w-0 space-y-2">
                  <Input
                    id="profile-name"
                    name="displayName"
                    required
                    minLength={2}
                    maxLength={32}
                    autoComplete="nickname"
                    spellCheck={false}
                    disabled={saving}
                    className={formControl}
                    aria-invalid={!!nameError}
                    aria-describedby={
                      nameError ? 'profile-name-hint profile-name-error' : 'profile-name-hint'
                    }
                  />
                  <FieldDescription id="profile-name-hint">
                    От 2 до 32 символов. Это имя видят другие игроки.
                  </FieldDescription>
                  <FieldError id="profile-name-error" errors={[nameError]} />
                </div>
              </Field>
              <Field className={formRow}>
                <FieldLabel htmlFor="profile-gender" className={formLabel}>
                  Пол персонажа
                </FieldLabel>
                <Select
                  id="profile-gender"
                  name="characterGender"
                  disabled={saving}
                  className="min-h-12 bg-card ps-4"
                >
                  <option value="unspecified">Не указан</option>
                  <option value="male">Мужской</option>
                  <option value="female">Женский</option>
                </Select>
              </Field>
              <Field className={formRow}>
                <FieldLabel htmlFor="profile-description" className={formLabel}>
                  Описание профиля
                </FieldLabel>
                <div className="min-w-0 space-y-2">
                  <div className="relative">
                    <Textarea
                      id="profile-description"
                      name="description"
                      maxLength={300}
                      rows={4}
                      disabled={saving}
                      className="min-h-35 max-h-75 bg-card px-4 pt-3 pb-8"
                      aria-describedby="profile-description-hint profile-description-count"
                    />
                    <span
                      id="profile-description-count"
                      className="pointer-events-none absolute end-4 bottom-2 text-xs text-muted-foreground tabular-nums"
                    >
                      {description.length} / 300
                    </span>
                  </div>
                  <FieldDescription id="profile-description-hint">
                    Описание видно другим игрокам в вашем профиле.
                  </FieldDescription>
                </div>
              </Field>
              {preparing && (
                <Text role="status" className="m-0 text-sm">
                  Подготавливаем фотографию…
                </Text>
              )}
              {error && (
                <Text role="alert" className="m-0 text-destructive">
                  {error}
                </Text>
              )}
            </div>
            <DialogFooter className="shrink-0 border-0 border-t border-solid border-(--border) px-4 py-4 min-[371px]:px-6 min-[701px]:px-8 min-[701px]:py-5">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={handleCancel}
                disabled={saving}
                className="max-[700px]:flex-1 max-[700px]:px-3"
              >
                Отменить
              </Button>
              <Button
                type="submit"
                variant="default"
                size="lg"
                loading={saving}
                disabled={preparing}
                className="max-[700px]:flex-1 max-[700px]:px-3"
              >
                {saving ? 'Сохраняем…' : 'Сохранить'}
              </Button>
            </DialogFooter>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
};
