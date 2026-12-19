import { DomainException } from '../common/errors/domain.exception';

export const usersErrors = {
  emailTaken: () =>
    new DomainException(
      409,
      'USER_EMAIL_TAKEN',
      'Ya existe una cuenta con ese correo',
    ),
  notFound: () =>
    new DomainException(
      404,
      'USER_NOT_FOUND',
      'No existe una cuenta con ese id',
    ),
  lastSuperadminProtected: () =>
    new DomainException(
      409,
      'LAST_SUPERADMIN_PROTECTED',
      'El sistema no puede quedar sin ningún SUPERADMIN activo',
    ),
  cannotModifySelf: () =>
    new DomainException(
      409,
      'CANNOT_MODIFY_SELF',
      'No podés desactivar tu propia cuenta ni quitarte el rol SUPERADMIN',
    ),
};
