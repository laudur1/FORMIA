# Verificación previa a publicar FORM LDV

La actualización conserva el dominio y el almacén de proyectos del sitio existente. Las cuentas se copian una sola vez a Netlify Database conservando su identificador, sus membresías y los vínculos a sus proyectos. No se reutilizan contraseñas ni sesiones anteriores. Un cliente existente vuelve a confirmar su correo con «Crear cuenta» para vincular ese mismo registro. No es necesario importar proyectos desde el navegador si no hay ninguno pendiente.

## Configuración indispensable

Configura estas variables privadas para Functions con valores del entorno correspondiente. Usa una aplicación REST de Sandbox para el Deploy Preview y una aplicación REST Live de la cuenta Business para producción. El enlace de pago fijo no sustituye esta configuración: el servidor crea y verifica un pedido diferente para cada cliente.

| Variable | Uso |
| --- | --- |
| `PAYPAL_CLIENT_ID` | Identificador de la aplicación REST de PayPal. |
| `PAYPAL_CLIENT_SECRET` | Secreto de esa misma aplicación REST. |
| `PAYPAL_MERCHANT_ID` | ID de vendedor de la cuenta que recibe el pago y que el servidor exige que coincida. |
| `PAYPAL_WEBHOOK_ID` | ID del webhook de esa misma aplicación. Es obligatorio en producción y necesario en el Deploy Preview para verificar las notificaciones. |
| `LDV_OWNER_SETUP_SECRET` | Clave privada elegida por la administradora, de 32 a 256 caracteres. Se introduce en `/?open=admin` y debe conservarse en el servidor para el inicio de sesión y la recuperación del código. Usa claves distintas en producción y en la vista previa. |

Registra el webhook de PayPal para `CHECKOUT.ORDER.APPROVED` y `PAYMENT.CAPTURE.COMPLETED`. En producción, el destino es `https://formldv.netlify.app/.netlify/functions/api?action=paypal_webhook`. Para Sandbox, usa la misma ruta en el dominio de la vista previa. Sin webhook en Sandbox se puede verificar el retorno de Checkout, pero no la recepción real de notificaciones.

En la vista previa se guardó `PAYPAL_CLIENT_ID`; faltan `PAYPAL_CLIENT_SECRET`, `PAYPAL_MERCHANT_ID`, `PAYPAL_WEBHOOK_ID` y `LDV_OWNER_SETUP_SECRET`. Mientras falte el secreto de PayPal o el ID de vendedor, el sitio mantiene el cobro desactivado. Sin la clave privada tampoco permite instalar la cuenta administrativa. No hay cobros, usuarios ni membresías simulados en la aplicación. Antes de publicar, verifica que el identificador y los demás valores de producción correspondan al entorno Live de tu cuenta Business.

La confirmación por correo ya está habilitada en Netlify Identity. No habilites la confirmación automática. El PIN de seis dígitos acompaña la contraseña; no es un factor independiente. Para recuperar ambos, usa el enlace de recuperación del correo reservado y elige una contraseña nueva y un código nuevo. Gmail no es necesario para confirmar ni recuperar cuentas; el módulo de Gmail existente es opcional para los recibos y las notificaciones de retracto.

## Pruebas de aceptación

1. En el Deploy Preview, abre `/?open=admin`, verifica el correo reservado y completa la instalación. Si el enlace de Identity apunta al dominio principal, abre su fragmento (desde `#`, incluido) en la raíz del Deploy Preview para probar el código nuevo, sin compartir el enlace. Comprueba que un intento posterior de instalar la administradora se rechace, que el inicio de sesión exija el código y que la recuperación invalide las sesiones anteriores. Usa el mismo correo al probar la vista previa y la instalación definitiva: Netlify Identity pertenece al sitio; la autorización de administradora queda separada por contexto.
2. Registra un cliente de prueba, confirma el correo y verifica que no pueda abrir el Atelier sin pagar. Completa un pedido Sandbox de 150 USD. Comprueba que un cobro pendiente no habilite el acceso ni permita iniciar de nuevo el pago. Una vez capturado, la administradora debe aprobarlo en «Usuarios». Al repetir la notificación o la aprobación no debe añadirse otro período.
3. En un segundo computador, inicia sesión como ese cliente y comprueba el acceso tras la aprobación. Guarda un proyecto, ábrelo en el primer computador y valida que otro cliente no pueda verlo. En Sandbox, prueba una membresía vencida y luego su renovación: el proyecto debe seguir disponible después de recuperar el acceso.
4. Antes de publicar, valida la persistencia tras otro Deploy Preview, la recepción del webhook firmado, las herramientas de patronaje, escalado, tendido y fichas técnicas, y la configuración Live del mismo sitio. Publica solo después de completar la verificación.
