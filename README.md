# Sudoku PWA

## Resumen del Proyecto

He desarrollado una aplicación web de Sudoku completa y minimalista utilizando **React** y **Tailwind CSS**, preconfigurada para funcionar offline como una PWA (Progressive Web App). El proyecto fue inicializado con Vite para garantizar una carga súper rápida.

## Características Implementadas

1. **Diseño Visual (Modo Oscuro Nativo)**
   - El diseño utiliza colores intensos inspirados en paletas oscuras (fondos grises oscuros `slate-900`/`slate-800`), logrando una excelente apariencia moderna.
   - Cuenta con realce visual dinámico: la celda seleccionada resalta la fila, la columna y su bloque respectivo de 3x3. Las selecciones incorrectas del jugador saltan a la vista en color rojo.

2. **Lógica Completa de Sudoku**
   - Incorpora en `src/utils/sudoku.js` un generador que utiliza backtracking rápido.
   - Provee de 3 dificultades: Fácil, Medio y Difícil, que sustraen el número apropiado de casillas en la superficie dependiendo del retador.
   - El teclado interactivo en pantalla (1-9 más botón de borrado) se complementa con **soporte completo para teclado físico** (flechas numéricas y suprimir/retroceso) facilitando el ingreso de números de escritorio.

3. **Retención de Estado y Soporte Offline (PWA)**
   - La partida actual se autoguarda inteligentemente en `localStorage`, recargando el puzzle y su dificultad exactamente en donde lo dejaste inclusive tras cerrar el navegador.
   - El plugin `vite-plugin-pwa` genera los *Service Workers* y el *manifest.webmanifest* indispensables para instalar tu aplicación nativamente desde el navegador y funcionar totalmente en modo offline.

## Archivos Críticos Construidos

- `package.json` (Configuraciones de Vite y PWA)
- `src/App.jsx` (Estado global, manejadores y renderización principal)
- `src/utils/sudoku.js` (El cerebro del puzzle)
- `src/components/Board.jsx` (Pintado del tablero)

## Instrucciones de Uso

Puedes empezar a desarrollar localmente o previsualizar el proyecto ejecutando los siguientes comandos en tu terminal dentro de la raíz del proyecto:

### Modo Desarrollo

```bash
npm run dev
```

Esto abrirá un servidor local con tu juego listo para jugar.

### Modo Producción y PWA

Para compilar para producción y probar las funcionalidades completas como PWA (Service Workers, etc.):

```bash
npm run build && npm run preview
```

