/* shared/separateur/separateur.ts — ornement de séparation sous les titres : <div lbc-separateur></div> */
import { Component } from '@angular/core';

@Component({
  selector: 'div[lbc-separateur]',
  host: { class: 'separateur', 'aria-hidden': 'true' },
  template: '<img src="icons/orn.png" alt="">',
})
export class Separateur {}
