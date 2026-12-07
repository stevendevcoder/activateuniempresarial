export const environment = {
  production: true,
  // Vacío: las llamadas van a /api en el mismo origen y Nginx las reenvía al backend
  apiUrl: '',
  /**
   * Configuración pública del proyecto de Firebase (Authentication).
   * El apiKey de una app web de Firebase NO es un secreto: identifica al
   * proyecto y viaja en el bundle. La seguridad la dan las reglas de Firebase
   * y los dominios autorizados en la consola, no ocultar esta configuración.
   */
  firebase: {
    apiKey: 'AIzaSyB_ODygLpjkjfz0q2Dd6QF5zEILxILHUAQ',
    authDomain: 'ecoredmicroservicios.firebaseapp.com',
    projectId: 'ecoredmicroservicios',
    storageBucket: 'ecoredmicroservicios.firebasestorage.app',
    messagingSenderId: '310702348626',
    appId: '1:310702348626:web:9acfee806a1181324f028b',
  },
};
