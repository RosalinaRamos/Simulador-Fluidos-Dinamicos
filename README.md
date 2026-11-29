# HYDROENERGY PRO
**Advanced Fluid Dynamics & Energy Simulation**

Laboratorio virtual tridimensional de balance de energía en sistemas fluidodinámicos.
Universidad César Vallejo · Facultad de Ingeniería · Ingeniería Mecánica Eléctrica
Curso: Principios de Máquinas Electromecánicas · Grupo 01

Integrantes: Miguel Angel Llacsa Elias · Heisser Huamani Cuaresma · Cristian Ali Casas Marrufo · Gustavo Adolfo Huaranga Trujillo · Rosalina Ramos Ayala

---

## 1. Abrir sin instalar nada (presentación)
Abra **`HYDROENERGY_PRO_portable.html`** con doble clic (Chrome o Edge actualizados). Es un único archivo con todo incluido y funciona sin internet.

## 2. Ejecutar desde Visual Studio Code en Windows
1. Instale **Node.js 18 o superior** (LTS) desde https://nodejs.org y reinicie VS Code.
2. Descomprima el ZIP y, en VS Code, elija **Archivo → Abrir carpeta…** y seleccione `HYDROENERGY-PRO`.
3. Abra la terminal (**Ver → Terminal** o `Ctrl + ñ`) y ejecute:
   ```bash
   npm install
   npm run dev
   ```
4. El navegador se abrirá en `http://localhost:5173`. Para detener el servidor pulse `Ctrl + C` en la terminal.

Si PowerShell bloquea `npm` ("la ejecución de scripts está deshabilitada"), use la terminal **Command Prompt** de VS Code o ejecute una vez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

### Otros comandos
| Comando | Resultado |
|---|---|
| `npm run build` | Sitio estático en `dist/` (para un servidor web o GitHub Pages) |
| `npm run build:portable` | Un solo archivo `dist-portable/index.html` |
| `npm run preview` | Sirve la versión compilada |
| `npm run test:physics` | 19 pruebas del motor físico (valores de referencia e identidades de conservación) |

## 3. Módulos
1. **Dashboard principal**: escena 3D (depósitos, bomba centrífuga con motor, tuberías transparentes, válvulas, caudalímetro, cuatro manómetros), indicadores en tiempo real, panel de control y gráficas.
2. **Laboratorio de continuidad**: Q = A·v y A₁v₁ = A₂v₂ con trazadores animados.
3. **Balance energético y Bernoulli**: caso ideal, real, con bomba y con turbina; piezómetros y líneas de energía.
4. **Sistema de bombeo hidráulico**: bomba 3D en corte, curvas de bomba y sistema, punto de operación y potencias.
5. **Pérdidas de energía**: Darcy–Weisbach, Colebrook, accesorios, diagrama de Moody y calculadora.
6. **Laboratorio de aceleración**: aceleración media, convectiva (tobera) y local (arranque y parada).
7. **Análisis de rendimiento**: diagrama de Sankey, rendimientos y curva de la instalación.
8. **Experimentos**: siete experimentos con objetivo, variables, procedimiento, tabla, gráfica, interpretación y conclusión; registro de mediciones reales.
9. **Resultados y reportes**: tablas, escenarios comparados, exportación a PDF y a CSV.
10. **Fundamentos teóricos**: definiciones, ecuaciones (KaTeX), unidades SI e interpretación.

## 4. Modelo físico, hipótesis y limitaciones
- Flujo **unidimensional, estacionario e incompresible**, con α = 1. **No es un solucionador CFD.**
- Factor de fricción: 64/Re en régimen laminar, Colebrook–White (Newton–Raphson) en régimen turbulento e interpolación lineal en la transición (2300 < Re < 4000).
- Coeficientes K de Çengel & Cimbala (2018), tabla 8-4.
- Bomba: **modelo parabólico documentado** H = H₀(N/N₀)² − kQ², coherente con las leyes de afinidad. No representa la curva de un fabricante.
- Rendimientos de la bomba y del motor constantes (dato introducido).
- Arranque y parada: modelo de **columna rígida**, Σ(L/gA)·dQ/dt = H_B − H_sys, con válvula de retención. No incluye golpe de ariete.
- La escena 3D es un esquema **no a escala**. Las cotas reales se muestran en etiquetas y en las fichas de información.
- Ningún resultado usa números aleatorios. La aleatoriedad se limita a la posición gráfica inicial de las partículas, con semilla fija.
- El simulador **no genera datos experimentales**. Solo se muestran como tales las mediciones que el usuario registra.

## 5. Estructura
```
index.html · package.json · vite.config.js · README.md
src/main.js
src/styles/       global, landing, dashboard, animations, responsive
src/core/         store (estado y transitorio), ui, format, team
src/components/   navigation, dashboard, controls, indicators, landing
src/simulation/   scene, camera, lighting, materials, pipeline, particles, waterFlow, pump3D, pumpScene
src/physics/      constants, continuity, bernoulli, energyBalance, frictionLosses, pumpCalculations, efficiency, acceleration, validation
src/charts/       theme, pressureChart, velocityChart, energyChart, performanceChart
src/modules/      continuity, bernoulli, pumping, losses, acceleration, performance, experiments, results, theory
src/experiments/  experimentManager, scenarios
src/reports/      pdfGenerator
tests/            physics.test.js
```
Tecnologías: Vite 5, Three.js r169 (WebGL), Chart.js 4, GSAP 3, KaTeX, Lucide, jsPDF + autoTable. Fuentes Manrope y Unbounded incluidas localmente.

## 6. Referencias principales
- Çengel, Y. A., & Cimbala, J. M. (2018). *Mecánica de fluidos: fundamentos y aplicaciones* (4.ª ed.). McGraw-Hill.
- Mott, R. L., & Untener, J. A. (2015). *Mecánica de fluidos* (7.ª ed.). Pearson.
- Colebrook, C. F. (1939). Turbulent flow in pipes, with particular reference to the transition region between the smooth and rough pipe laws. *Journal of the ICE, 11*(4), 133–156.
