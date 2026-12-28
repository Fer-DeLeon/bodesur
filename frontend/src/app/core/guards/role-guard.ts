import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const roleGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  
  const rolUsuario = localStorage.getItem('rolUsuario');
  
  const rolesPermitidos = route.data['roles'] as Array<string>;

  if (rolUsuario && rolesPermitidos.includes(rolUsuario)) {
    return true; 
  }

  router.navigate(['/ingreso-local']);
  return false;
};