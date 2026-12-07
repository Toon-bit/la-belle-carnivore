/* shared/pluriel.ts — accord au pluriel dans les gabarits :
   {{ nombre | pluriel: 'plante' : 'plantes' }} → « 3 plantes » (voir shared/texte.ts). */
import { Pipe, PipeTransform } from '@angular/core';
import { pluriel } from './texte';

@Pipe({ name: 'pluriel' })
export class Pluriel implements PipeTransform {
  transform(nombre: number, un: string, plusieurs: string): string { return pluriel(nombre, un, plusieurs); }
}
