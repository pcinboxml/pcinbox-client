"use client";

import { useTheme } from "@mui/material";
import { DataGrid, GridColDef, GridRowsProp } from "@mui/x-data-grid";

const Table = ({
  rowsDataGrid,
  columnsDataGrid,
}: {
  rowsDataGrid: GridRowsProp;
  columnsDataGrid: GridColDef[];
}) => {
  const theme = useTheme();
  const divider = theme.palette.divider;

  return (
    rowsDataGrid.length > 0 &&
    columnsDataGrid.length > 0 && (
      <DataGrid
        rows={rowsDataGrid || []}
        columns={columnsDataGrid || []}
        disableColumnMenu
        disableColumnSorting
        disableColumnFilter
        localeText={{
          noRowsLabel: "Sin datos para mostrar",
          paginationRowsPerPage: "Número de pagina",
        }}
        initialState={{
          pagination: {
            paginationModel: {
              pageSize: 10,
              page: 0,
            },
          },
        }}
        rowHeight={80}
        sx={{
          "& .MuiDataGrid-cell": {
            borderRight: `1px solid ${divider}`,
          },
          "& .MuiDataGrid-columnHeaders": {
            borderBottom: `1px solid ${divider}`,
          },
          "& .MuiDataGrid-columnHeaderTitle": {
            fontSize: "18px",
            fontWeight: "500",
            color: theme.palette.text.secondary,
            display: "block",
            margin: "auto",
          },
          "& .MuiDataGrid-iconButtonContainer, & .MuiDataGrid-menuIcon, & .MuiDataGrid-sortIcon":
            {
              display: "none",
            },
          "& .MuiDataGrid-footerContainer": {
            justifyContent: "flex-end",
          },
        }}
        getRowHeight={() => "auto"}
        getRowId={(row) => `${row.id}-${row.storeId ?? "null"}`}
      />
    )
  );
};

export default Table;
