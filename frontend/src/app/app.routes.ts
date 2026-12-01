import { Routes } from '@angular/router';
import { BusquedaComponent } from './components/busqueda/busqueda.component';
import { ExpedienteComponent } from './components/expediente/expediente.component';

export const routes: Routes = [
  { path: '', component: BusquedaComponent },
  { path: 'expediente/:ref', component: ExpedienteComponent },
  { path: '**', redirectTo: '' }
];
