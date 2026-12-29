# Digitalización de patrones manuales: escala y líneas de construcción

Actualización limitada al asistente existente «Digitalizar patrón hecho a mano», sus cálculos y su guía. La ilustración de preparación de captura se conserva; se retira la modalidad de práctica.

## Uso
1. Fotografía el patrón plano, perpendicularmente, con papel de referencia de tamaño físico conocido (5 × 5 cm o 10 × 10 cm, por ejemplo).
2. Selecciona la escala original 1:1, 1:2, 1:4, personalizada o desconocida, y elige convertir a tamaño real (1:1) o conservar el tamaño físico del papel.
3. Introduce el ancho y alto **físicos** del papel de referencia (preferiblemente iguales). El sistema intenta detectar sus cuatro esquinas automáticamente al cargar la foto. Si encuentra varios cuadros, selecciona el correcto con un clic; si no identifica uno con seguridad, marcas las esquinas manualmente. Puedes arrastrar cualquier esquina para ajustarla. Las medidas adicionales ya no son obligatorias para una escala conocida. Si la escala es desconocida y se quiere convertir a 1:1, una distancia real determina el factor; las demás (hasta ocho en total) son opcionales. Se puede conservar el tamaño físico sin conocer la escala.
4. La homografía de las cuatro esquinas corrige perspectiva planar. Si se añaden controles independientes, se mantiene la concordancia de hasta 2 mm y 1% en unidades a tamaño real. Las medidas duplicadas, situadas en el papel de calibración o incompatibles impiden avanzar hasta corregirlas o eliminarlas. Se recomienda comprobar distintas direcciones, pero no se requiere. La herramienta no deforma arbitrariamente el patrón para hacer coincidir valores; hay que recalibrar, corregir la medición o repetir la fotografía.
5. Detecta o traza el contorno. Revisa las líneas internas: la detección asistida de tinta produce trazos editables vinculados a la pieza, incluidos segmentos rectos, curvas aproximadas y cruces. Puedes eliminar candidatos, resaltarlos y añadir manualmente los que falten; también puedes declarar que no hay líneas internas o marcarlas manualmente. Es obligatoria la revisión cuando hay líneas internas.
6. Revisa el patrón y guárdalo. La ampliación uniforme se aplica a cada punto del contorno y de las referencias. Un diámetro explícito a tamaño real se mantiene en 1:1 o se reduce al tamaño físico elegido. El metadato conserva el factor de conversión, controles y modo de digitalización.

## Límites honestos
- La detección local de contraste no distingue por sí sola texto, manchas, pinzas, hilo o construcción semántica y puede omitir líneas muy tenues, pequeñas, texturadas o pegadas al borde. Revisa la imagen, corrige candidatos y marca referencias especiales manualmente. Los trazos discontinuos pueden resultar en segmentos independientes.
- Las medidas multipunto validan zonas y direcciones comprobadas, no certifican toda una fotografía deformada o una lente distorsionada. No se recrean partes ocultas.
- No se exige ningún proveedor nuevo. La detección trabaja en el dispositivo y no sube la foto a un servicio externo. Procesa una región recortada y limitada a 1400 px en su lado mayor; usa worker cuando es posible y limita el número de candidatos y nodos. La vista previa no dibuja nodos individuales de todos los candidatos salvo el seleccionado. No se ejecuta cuando se usan herramientas ajenas a la digitalización.
- La interfaz añade traducciones EN, FR, PT, DE e IT a los textos ES nuevos. La guía del manual se actualiza sin sustituir instrucciones de otras herramientas.

Pruebas: `node tests/digitization-scale.test.mjs` y `node tests/digitization-assembly.test.mjs`. Se comprobó en un navegador Qt local con una imagen PNG ficticia: carga, calibración, bloqueo de una medida errónea, conversión de mitad de escala a 40 × 48 cm, detección y revisión de trazos, y guardado de objetos CAD nativos vinculados. 

Corrección del empaquetado: el código de geometría incorporado al HTML se conserva como texto literal para que el empaquetador del Worker no introduzca referencias auxiliares como __name. Los avisos conocidos se traducen y las excepciones técnicas inesperadas se registran en consola con un aviso comprensible en el idioma seleccionado.

La foto original y la vista previa tienen áreas más altas y controles independientes para mover a izquierda, derecha, arriba y abajo, ampliar/reducir y restablecer. La rueda mantiene fijo el punto bajo el cursor, incluso con varios eventos entre fotogramas. Las medidas de la pieza no cambian al navegar.

La detección del cuadrado utiliza contraste, componentes de color y ajuste de cuatro bordes. Trabaja sobre una rasterización acotada a 1100 px por lado, con refinamiento local en la foto original y un trabajador cuando está disponible. No puede distinguir de forma infalible un cuadrado de referencia de otros cuadrados del mismo aspecto; el usuario comprueba la selección y puede corregirla. Las imágenes con poco contraste, reflejos, pliegues, esquinas ocultas o perspectiva excesiva pueden necesitar marcación manual. Se dibuja solo la vista que cambia durante el zoom o desplazamiento, sin recalcular la calibración.

Prueba adicional: node tests/digitization-reference.test.mjs (cuadros rectos, inclinados, perspectiva, color neutro y saturado, ambigüedad, ausencia de referencia y anclaje del zoom).
