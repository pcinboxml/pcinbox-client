"use client";



import { useCallback } from "react";

import usePasarelaDePagos from "../services/pasarela-de-pagos/usePasarelaDePagos";

import ProductI from "../interfaces/products/product.interface";
import { normalizeProductsFromApi } from "../utils/jsonSafe";

import {

  type DeliveryValidationIssue,

  type ProductSnapshot,

} from "../utils/checkoutValidation";



export type CheckoutProductGroup = {

  groupKey: string;

  storeId: string;

  providerId: number;

  label: string;

  subtotal: number;

  products: ProductI[];

};



export type DeliveryValidationResult = {

  valid: boolean;

  groups: CheckoutProductGroup[];

  issues: DeliveryValidationIssue[];

};



export function useCheckoutDeliveryValidate() {

  const { requestPostPagos } = usePasarelaDePagos();



  const validateDelivery = useCallback(

    async (

      dataProduct: ProductI[] | null | undefined,

      dataPurchase: Record<string, unknown> | undefined,

    ): Promise<DeliveryValidationResult> => {

      if (!dataProduct?.length) {

        return {

          valid: false,

          groups: [],

          issues: [

            {

              groupKey: "",

              label: "",

              code: "missing_group",

              message: "No hay productos para configurar entrega.",

            },

          ],

        };

      }



      try {

        const resp = await requestPostPagos(
          {
            dataProduct: normalizeProductsFromApi(dataProduct),
            dataPurchase,
          },
          "/checkout/delivery-validate",
        );



        if (resp.status === 200 && resp.data?.data) {

          return {

            valid: Boolean(resp.data.data.valid),

            groups: (resp.data.data.groups || []) as CheckoutProductGroup[],

            issues: (resp.data.data.issues || []) as DeliveryValidationIssue[],

          };

        }

      } catch {

        // handled below

      }



      return {

        valid: false,

        groups: [],

        issues: [

          {

            groupKey: "",

            label: "",

            code: "missing_group",

            message: "No se pudo validar la configuración de entrega.",

          },

        ],

      };

    },

    [requestPostPagos],

  );



  return { validateDelivery };

}



export default useCheckoutDeliveryValidate;



export type { ProductSnapshot };

