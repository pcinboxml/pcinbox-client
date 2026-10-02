"use client";
import React from "react";
import "../terminos_y_condiciones/terminoscondiciones.css";

const TerminosServicioTecnico = () => {
  return (
    <div>
      <div className="terms-container">
        <header className="terms-header">
          <h1>Carta responsiva profesional de servicio técnico</h1>
          <p className="last-updated">Términos y condiciones</p>
        </header>

        <section className="terms-section">
          <p>
            PCINBOX realizará los servicios solicitados aplicando las debidas
            medidas de seguridad, procedimientos técnicos adecuados, cuidados
            correspondientes y profesionalismo requerido para la manipulación,
            diagnóstico, instalación, mantenimiento y reparación de los equipos
            y/o componentes del cliente.
          </p>

          <p>
            1. El cliente autoriza a PCINBOX a realizar la revisión, diagnóstico,
            mantenimiento, ensamble, instalación y/o reparación del equipo
            anteriormente descrito.
          </p>
          <p>
            2. El tiempo de diagnóstico y reparación puede variar dependiendo de
            la complejidad de la falla, disponibilidad de refacciones, tiempos
            de proveedores, validaciones técnicas y procesos relacionados con
            garantía o soporte.
          </p>
          <p>
            3. PCINBOX no se hace responsable por pérdida de información,
            archivos, programas, licencias, cuentas, configuraciones o
            respaldos almacenados en el equipo. Es responsabilidad del cliente
            contar con respaldo previo de su información.
          </p>
          <p>
            4. PCINBOX no se hace responsable por fracturas, desprendimientos,
            fisuras o rupturas en plásticos, carcasas, bisagras, pestañas,
            clips o componentes estructurales del equipo que presenten desgaste
            previo, fragilidad, deformación, cristalización, daño oculto o
            deterioro ocasionado por antigüedad, uso continuo, desgaste
            estructural, calor o exposición prolongada a altas temperaturas,
            aun cuando dichos daños puedan manifestarse durante el proceso de
            desmontaje, diagnóstico o servicio técnico.
          </p>
          <p>
            5. En caso de requerirse cambio de componentes, refacciones,
            accesorios o servicios adicionales, se notificará previamente al
            cliente para su autorización correspondiente. Una vez autorizados,
            dichos conceptos deberán ser cubiertos mediante pago anticipado
            parcial o total antes de proceder con su adquisición, instalación o
            ejecución.
          </p>
          <p>
            6. Los equipos no recogidos dentro de los 7 días naturales
            posteriores al aviso de término de servicio o diagnóstico
            —notificado a través de llamada telefónica, mensaje de WhatsApp o
            correo electrónico registrado al momento de la recepción—
            generarán un cargo único por resguardo de $150.00 MXN, aplicable
            conforme a la tarifa vigente en sucursal. Después de 15 días
            naturales sin respuesta, pago, autorización o recolección por
            parte del cliente a partir de dicha notificación, PCINBOX podrá
            considerar el servicio concluido y deslindarse de cualquier
            responsabilidad relacionada con el almacenamiento, resguardo,
            integridad física o seguimiento del equipo.
          </p>
          <p>
            7. El cliente declara que el equipo no contiene material ilícito,
            restringido o que infrinja disposiciones legales vigentes.
          </p>
          <p>
            8. PCINBOX realizará pruebas básicas de funcionamiento antes de la
            entrega del equipo.
          </p>
          <p>
            9. Todo servicio realizado cuenta únicamente con garantía limitada
            sobre la reparación efectuada y/o componentes instalados por
            PCINBOX, exclusivamente bajo condiciones normales de uso.
          </p>
          <p>
            10. La garantía quedará anulada en caso de manipulación por
            terceros, daños físicos, variaciones de voltaje, humedad,
            sulfatación, golpes, sobrecalentamiento, mala instalación externa,
            mal uso del equipo o daños ocasionados por residuos, infestación o
            presencia de insectos y/o fauna nociva dentro del equipo,
            incluyendo cucarachas, &quot;juanitos&quot;, tecuejos u otros
            similares.
          </p>
          <p>
            11. PCINBOX no se hace responsable por componentes, accesorios o
            piezas proporcionadas por el cliente que presenten fallas de
            fábrica, incompatibilidad, funcionamiento parcial, daños ocultos,
            alteraciones, productos reacondicionados, clones, falsificaciones o
            cualquier defecto previo a la instalación o prueba, aun cuando
            dichos componentes sean nuevos, se encuentren sellados o hayan sido
            adquiridos recientemente.
          </p>
          <p>
            Asimismo, el cliente entiende y acepta que algunos componentes
            pueden no funcionar correctamente debido a defectos de fabricación,
            incompatibilidad entre hardware, originalidad o autenticidad del
            producto, situaciones ajenas a PCINBOX o limitaciones propias del
            fabricante.
          </p>
          <p>
            12. PCINBOX no se hace responsable por fallas preexistentes, daños
            ocultos, humedad, sulfatación, reparaciones previas, falsos
            contactos, cortos eléctricos o desgaste natural de componentes
            detectados antes, durante o después del servicio técnico.
          </p>
          <p>
            13. PCINBOX no se hace responsable por licencias no originales,
            software previamente instalado por terceros, bloqueos de cuentas,
            restricciones de fabricante o pérdida de acceso derivada de
            configuraciones previas del usuario.
          </p>
          <p>
            14. Al firmar este documento, el cliente manifiesta haber leído y
            comprendido el presente documento, aceptando los términos y
            condiciones anteriormente descritos.
          </p>
        </section>

        <footer className="terms-footer">
          <p>
            © {new Date().getFullYear()} PCINBOX. Todos los derechos reservados.
          </p>
        </footer>
      </div>
    </div>
  );
};

export default TerminosServicioTecnico;
