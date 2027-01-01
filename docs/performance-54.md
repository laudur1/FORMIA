# Optimización del motor de FORM LVDV
Alcance: rendimiento exclusivamente. No modifica la interfaz, tolerancias, reglas de herramientas, datos industriales, registro, pagos ni formato de los proyectos.

## Cambios internos
- Índice jerárquico de cajas de segmentos para descartar pares que no pueden intersectarse. Mantiene el orden original de pares, los predicados y EPS existentes, incluidas las coincidencias y superposiciones. Si todos los segmentos son candidatos o el índice no conviene, usa el recorrido previo.
- Reutilización de geometría, longitud y controles Bézier solo cuando siguen coincidiendo las coordenadas, los indicadores y los controles numéricos. Una edición incluso dentro del mismo arreglo invalida el registro. La curva nativa se dibuja con sus mismos controles sin generar antes una polilínea innecesaria; las operaciones geométricas conservan sus muestras y tolerancias.
- Selección del punto más cercano en curvas: se descartan exclusivamente segmentos cuya caja de controles impide superar una distancia ya conocida; el cálculo y los desempates originales se conservan.
- Supresión de nodos visuales superpuestos mediante celdas de 12 px, con idéntico umbral y orden. No elimina nodos del modelo ni del escalado.
- Índice temporal de piezas por ID durante el dibujo de referencias industriales y notas de tallas escaladas; se conservan la primera coincidencia, la resolución de cadena y sus ciclos.
- El servidor omite la transacción de almacenamiento únicamente cuando el JSON final es idéntico, carácter por carácter, al estado recién leído de la base. No se omite la primera persistencia ni se altera la serialización, el control de acceso o el contenido; la copia temporal se libera al guardar.

## Verificación
Ejecutar `node tests/performance54.test.mjs` y los nueve tests `tests/digitization-*.test.mjs`. Se comprueban igualdad de intersecciones y orden, solapamientos, precisión EPS, edición posterior, invalidación por coordenadas y controles, nearest-point, marcaciones escaladas, espaciado visual, persistencia inicial y tras fallos y sintaxis de los scripts ensamblados.

Micropruebas locales Node, antes y después sobre la versión del repositorio; mediana de cinco repeticiones. No representan tiempos completos de interfaz ni de servidores públicos. Casos sintéticos, no archivos de usuarios:
- Intersección de dos contornos de 900 y 760 puntos: 2,45 a 0,34 ms (aprox. 7,2×).
- Actualización de intersecciones en tres geometrías complejas: 83,27 a 29,00 ms (aprox. 2,9×).
- Punto más próximo en curva nativa de 160 controles: 1,80 a 0,65 ms (aprox. 2,8×).
- Generación de comandos de dibujo de 100 curvas: 8,77 a 6,08 ms (aprox. 1,4×).
- Filtrado de 2500 nodos visuales: 515,63 a 8,25 ms (aprox. 62× en ese caso de estrés aislado; no es un aumento equivalente del FPS).
Se requiere comprobar el despliegue y la respuesta en un navegador real para evaluar latencias de pantalla y red. No se promete un multiplicador global.
