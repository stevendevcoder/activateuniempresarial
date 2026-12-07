import { Component } from '@angular/core';
import { DialogComponent } from './shared/dialog.component';
import { IonApp, IonRouterOutlet } from '@ionic/angular';

@Component({
  selector: 'app-root',
  imports: [DialogComponent, IonApp, IonRouterOutlet],
  template: `<ion-app><ion-router-outlet /><app-dialog /></ion-app>`,
})
export class AppComponent {}
