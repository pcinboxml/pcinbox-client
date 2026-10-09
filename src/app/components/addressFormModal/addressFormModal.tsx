// // components/AddressFormModal.tsx
// import { AddressI } from "@/app/interfaces/address/address.interface";
// import PostalCodeLookupI from "@/app/interfaces/geonames/postalCodeLookupJSON/postalCodeLookupJSON.interface";
// import { DataSendI } from "@/app/interfaces/perfil/perfil.interface";
// import useOpcionesEntrega from "@/app/opciones-entrega/useOpcionesEntrega";
// import { useTheContext } from "@/app/services/globalContext";
// import useService from "@/app/services/useService";
// import React, { ChangeEvent, SyntheticEvent, useState } from "react";
// import { MdAutorenew } from "react-icons/md";

// interface Props {
//   dataAddress: DataSendI;

//   styles: any;
// }

// const AddressFormModal: React.FC<Props> = ({
//   dataAddress,

//   styles,
// }) => {
//   const [postalCodes, setPostalCodes] = useState<PostalCodeLookupI[]>([]);
//   const { isEditAddress, setDataAddress, setDataUserAddress } =
//     useOpcionesEntrega();
//   const { requestPost } = useService();
//   const { setDataModal } = useTheContext();
//   const [loadingRegisterAddress, setLoadingRegisterAddress] =
//     useState<boolean>(false);

//   const handleOnChange = async (event: ChangeEvent<HTMLInputElement>) => {
//     const { name, value } = event.target;

//     if (name == "codePostal" && value.length == 5) {
//       const resp = await requestPost(
//         {
//           postalCode: value,
//         },
//         "/geonames/getAddressWithPostalCode"
//       );

//       if (resp.status == 200) {
//         const dataResp = await resp.data.data;

//         setPostalCodes(dataResp.postalcodes);
//       }
//     } else if (name == "codePostal" && value.length < 5) {
//       setPostalCodes([]);
//     }

//     setDataAddress((prev) => ({
//       ...prev,
//       [name]: value,
//     }));
//   };

//   const handleOnSelect = async (
//     event: SyntheticEvent<HTMLSelectElement, Event>
//   ) => {
//     const { name, value } = event.currentTarget;

//     setDataAddress((prev) => ({
//       ...prev,
//       cologne: name == "cologne" ? value : "",
//       state: postalCodes[0].adminName1,
//       city: postalCodes[0].adminName3,
//     }));
//   };

//   const registerAddress = async (dataAddress: DataSendI) => {
//     const excludeKeys = ["noInt", "phone2"];

//     const emptyFields = Object.entries(dataAddress)
//       .filter(
//         ([key, value]) =>
//           !excludeKeys.includes(key) &&
//           (value === "" || value === null || value === undefined)
//       )
//       .map(([key]) => key);

//     if (emptyFields.length > 0) {
//       setDataModal({
//         isOpen: true,
//         message: "Completa los campos",
//         title: "Error",
//         type: "error",
//         onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
//         onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
//       });
//       return;
//     }

//     setLoadingRegisterAddress(true);

//     try {
//       const resp = await requestPost(
//         isEditAddress.edit == false
//           ? dataAddress
//           : {
//               ...dataAddress,
//               idAddress: isEditAddress.idAddress,
//             },
//         isEditAddress.edit == false
//           ? "/address/registerAddress"
//           : "/address/updatedAddress"
//       );

//       setLoadingRegisterAddress(false);

//       if (resp && resp.status == 200) {
//         setDataModal({
//           isOpen: true,
//           message:
//             isEditAddress.edit == false
//               ? "Tu domicilio se creo correctamente"
//               : "Tu domicilio se actualizo correctamente",
//           title: "Correcto",
//           type: "success",
//           onClose: async () => {
//             setDataModal((prev) => ({ ...prev, isOpen: false }));
//             const data: AddressI[] = await resp.data.data.data;
//             setDataUserAddress(data);
//             setDataAddress({
//               city: "",
//               codePostal: 0,
//               cologne: "",
//               country: "",
//               noExt: "",
//               phone1: "",
//               phone2: "",
//               state: "",
//               street: "",
//               noInt: "",
//             });
//           },
//           onConfirm: async () => {
//             setDataModal((prev) => ({ ...prev, isOpen: false }));
//             const data: AddressI[] = await resp.data.data.data;
//             setDataUserAddress(data);
//             setDataAddress({
//               city: "",
//               codePostal: 0,
//               cologne: "",
//               country: "",
//               noExt: "",
//               phone1: "",
//               phone2: "",
//               state: "",
//               street: "",
//               noInt: "",
//             });
//           },
//         });

//         return;
//       }
//     } catch (error: any) {
//       setLoadingRegisterAddress(false);

//       setDataModal({
//         isOpen: true,
//         message: error.response.data.message,
//         title: "Error",
//         type: "error",
//         onClose: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
//         onConfirm: () => setDataModal((prev) => ({ ...prev, isOpen: false })),
//       });
//       return;
//     }
//   };

//   return (
//     <div className="w-full flex justify-end">
//       <div className="w-[600px] max-h-[500px] min-h-[400px] overflow-y-auto px-3">
//         <span className="text-[var(--app-brand)] text-xl font-bold">Datos de Envío</span>

//         <form className="w-[100%] my-3 mx-auto">
//           <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
//             <label htmlFor="" className="text-[#808080] text-base text-end">
//               Calle:
//             </label>
//             <input
//               type="text"
//               className="form-control"
//               name="street"
//               value={dataAddress?.street}
//               onChange={handleOnChange}
//             />
//           </div>

//           <div className="grid grid-cols-[auto_auto] gap-2 items-end justify-end mt-4 relative">
//             <div
//               className="flex justify-center"
//               style={{ alignItems: "flex-end" }}
//             >
//               <label htmlFor="" className="text-[#808080] text-base mx-2 block">
//                 Número Ext:
//               </label>
//               <input
//                 type="text"
//                 className="form-control"
//                 name="noExt"
//                 value={dataAddress?.noExt}
//                 onChange={handleOnChange}
//               />
//             </div>
//             <div
//               className="flex justify-center"
//               style={{ alignItems: "flex-end" }}
//             >
//               <label htmlFor="" className="text-[#808080] text-base mx-2">
//                 Interior: (opcional)
//               </label>
//               <input
//                 type="text"
//                 className="form-control"
//                 name="noInt"
//                 value={dataAddress?.noInt}
//                 onChange={handleOnChange}
//               />
//             </div>
//           </div>

//           <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
//             <label htmlFor="" className="text-[#808080] text-base text-end">
//               Código Postal:
//             </label>

//             <input
//               type="number"
//               name="codePostal"
//               className="form-control"
//               onChange={handleOnChange}
//               value={
//                 dataAddress?.codePostal == 0 ? "" : dataAddress?.codePostal
//               }
//             />
//           </div>

//           <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
//             <label htmlFor="" className="text-[#808080] text-base text-end">
//               Colonia:
//             </label>

//             <select
//               name="cologne"
//               className="form-select"
//               disabled={postalCodes.length == 0}
//               onChange={handleOnSelect}
//               value={dataAddress.cologne ?? ""}
//             >
//               {postalCodes && postalCodes.length > 0 ? (
//                 <>
//                   <option value="">Selecciona una colonia</option>
//                   {postalCodes.map((pCodes) => (
//                     <option key={pCodes.placeName} value={pCodes.placeName}>
//                       {pCodes.placeName}
//                     </option>
//                   ))}
//                 </>
//               ) : (
//                 <option value="">Selecciona una colonia</option>
//               )}
//             </select>
//           </div>

//           <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
//             <label htmlFor="" className="text-[#808080] text-base text-end">
//               Estado:
//             </label>

//             <select
//               name="state"
//               className="form-select"
//               disabled={postalCodes.length === 0}
//               onChange={handleOnSelect}
//               value={dataAddress.state ?? ""}
//             >
//               <option value="">
//                 {postalCodes.length > 0
//                   ? postalCodes[0].adminName1
//                   : "Selecciona un estado"}
//               </option>
//             </select>
//           </div>

//           <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
//             <label htmlFor="" className="text-[#808080] text-base text-end">
//               Ciudad:
//             </label>
//             <select
//               name="city"
//               className="form-select"
//               disabled={postalCodes.length === 0}
//               onChange={handleOnSelect}
//               value={dataAddress.city ?? ""}
//             >
//               {postalCodes.length > 0 ? (
//                 <option value={postalCodes[0].adminName3}>
//                   {postalCodes[0].adminName3}
//                 </option>
//               ) : (
//                 <option value="">Selecciona una ciudad</option>
//               )}
//             </select>
//           </div>

//           <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
//             <label htmlFor="" className="text-[#808080] text-base text-end">
//               Teléfono 1:
//             </label>

//             <input
//               type="text"
//               className="form-control"
//               name="phone1"
//               onChange={handleOnChange}
//               value={dataAddress?.phone1}
//             />
//           </div>

//           <div className="grid grid-cols-[1fr_2fr] gap-2 items-center mt-4 relative">
//             <label htmlFor="" className="text-[#808080] text-base text-end">
//               Teléfono 2: <br /> (opcional)
//             </label>

//             <input
//               type="text"
//               className="form-control"
//               name="phone2"
//               onChange={handleOnChange}
//               value={dataAddress?.phone2}
//             />
//           </div>

//           <div
//             className={`grid grid-cols-[auto] gap-2 items-center mt-4 relative ${styles.containerBtnGuardar1}`}
//           >
//             <button
//               type="button"
//               onClick={() => {
//                 registerAddress(dataAddress);
//               }}
//               disabled={loadingRegisterAddress}
//               className="p-2 bg-[var(--app-brand)] text-[var(--app-brand-ink,#fff)] font-bold mt-4"
//               style={{ borderRadius: "10px" }}
//             >
//               {loadingRegisterAddress ? (
//                 <MdAutorenew size={20} className="m-auto the-spinner" />
//               ) : (
//                 "Guardar"
//               )}
//             </button>
//           </div>
//         </form>
//       </div>
//     </div>
//   );
// };

// export default AddressFormModal;
