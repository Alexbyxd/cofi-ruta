import { DomainException } from '../common/errors/domain.exception';

export const coffeeShopsErrors = {
  notFound: () =>
    new DomainException(404, 'COFFEE_SHOP_NOT_FOUND', 'La cafetería no existe'),
  slugTaken: () =>
    new DomainException(
      409,
      'COFFEE_SHOP_SLUG_TAKEN',
      'Ya existe una cafetería con ese slug',
    ),
  forbidden: () =>
    new DomainException(
      403,
      'COFFEE_SHOP_FORBIDDEN',
      'No tenés permiso para administrar esta cafetería',
    ),
  statusRequiresSuperadmin: () =>
    new DomainException(
      403,
      'STATUS_REQUIRES_SUPERADMIN',
      'Solo un SUPERADMIN puede cambiar el estado de una cafetería',
    ),
  menuItemNotFound: () =>
    new DomainException(
      404,
      'MENU_ITEM_NOT_FOUND',
      'El ítem de menú no existe en esta cafetería',
    ),
  menuItemNameTaken: () =>
    new DomainException(
      409,
      'MENU_ITEM_NAME_TAKEN',
      'Ya existe un ítem de menú con ese nombre en esta cafetería',
    ),
};
