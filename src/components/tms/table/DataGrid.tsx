import {
  DataGrid as MuiDataGrid,
  type GridColDef,
  type GridPaginationModel,
  type GridRowsProp,
} from "@mui/x-data-grid";

type AppDataGridProps = {
  rows?: GridRowsProp;
  columns?: GridColDef[];
  loading?: boolean;
  getRowId?: (row: any) => string | number;
  height?: number | string;
  pageSize?: number;
  getRowClassName?: (params: any) => string;
  onRowClick?: (params: any) => void;
  framed?: boolean;
  rowHoverColor?: string;
  striped?: boolean;
  headerTextTransform?: "none" | "uppercase";
  paginationMode?: "client" | "server";
  rowCount?: number;
  paginationModel?: GridPaginationModel;
  onPaginationModelChange?: (model: GridPaginationModel) => void;
  pageSizeOptions?: number[];
};

export default function AppDataGrid({
  rows = [],
  columns = [],
  loading = false,
  getRowId,
  height = 560,
  pageSize = 100,
  getRowClassName,
  onRowClick,
  framed = true,
  rowHoverColor = "#f8fafc",
  striped = false,
  headerTextTransform = "uppercase",
  paginationMode,
  rowCount,
  paginationModel,
  onPaginationModelChange,
  pageSizeOptions = [10, 25, 50, 100],
}: AppDataGridProps) {
  const resolveRowClassName = (params: any) => {
    const customClassName = getRowClassName?.(params) || "";
    const stripeClassName = striped && params.indexRelativeToCurrentPage % 2 === 1 ? "app-data-grid-striped-row" : "";

    return [stripeClassName, customClassName].filter(Boolean).join(" ");
  };

  return (
    <div
      className={
        framed
          ? "h-full min-h-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          : "h-full min-h-0 overflow-hidden bg-white"
      }
    >
      <div style={{ height, width: "100%", minHeight: 0 }}>
        <MuiDataGrid
          rows={rows}
          columns={columns}
          loading={loading}
          getRowId={getRowId}
          getRowClassName={resolveRowClassName}
          onRowClick={onRowClick}
          paginationMode={paginationMode}
          rowCount={rowCount}
          paginationModel={paginationModel}
          onPaginationModelChange={onPaginationModelChange}
          disableRowSelectionOnClick
          pageSizeOptions={pageSizeOptions}
          initialState={{
            pagination: {
              paginationModel: {
                pageSize,
                page: 0,
              },
            },
          }}
          sx={{
            border: "none",
            outline: "none !important",
            fontFamily: "inherit",
            height: "100%",

            "&:focus, &:focus-visible, &:focus-within": {
              outline: "none !important",
            },

            "& .MuiDataGrid-main": {
              minHeight: 0,
              outline: "none !important",
            },

            "& .MuiDataGrid-main:focus, & .MuiDataGrid-main:focus-visible, & .MuiDataGrid-main:focus-within": {
              outline: "none !important",
            },

            "& .MuiDataGrid-virtualScroller": {
              minHeight: 0,
              overflowX: "auto",
              overflowY: "auto",
              outline: "none !important",
            },

            "& .MuiDataGrid-virtualScroller:focus, & .MuiDataGrid-virtualScroller:focus-visible, & .MuiDataGrid-virtualScroller:focus-within": {
              outline: "none !important",
            },

            "& .MuiDataGrid-columnHeaders": {
              backgroundColor: "#f8fafc",
              color: "#64748b",
              fontSize: "12px",
              textTransform: headerTextTransform,
              letterSpacing: "0.04em",
              borderBottom: "1px solid #e2e8f0",
              minHeight: "48px !important",
              maxHeight: "48px !important",
              lineHeight: "48px !important",
            },

            "& .MuiDataGrid-columnHeader": {
              backgroundColor: "#f8fafc",
              outline: "none !important",
            },

            "& .MuiDataGrid-columnHeader:focus": {
              outline: "none !important",
            },

            "& .MuiDataGrid-columnHeader:focus-within": {
              outline: "none !important",
            },

            "& .MuiDataGrid-columnHeaderTitle": {
              fontWeight: 600,
            },

            "& .MuiDataGrid-cell": {
              color: "#334155",
              fontSize: "14px",
              borderBottom: "1px solid #f1f5f9",
              outline: "none !important",
            },

            "& .MuiDataGrid-cell:focus": {
              outline: "none !important",
            },

            "& .MuiDataGrid-cell:focus-within": {
              outline: "none !important",
            },

            "& .MuiDataGrid-row:hover": {
              backgroundColor: rowHoverColor,
            },

            "& .app-data-grid-striped-row": {
              backgroundColor: "#f8fafc",
            },

            "& .truck-empty-row": {
              backgroundColor: "#fcc9c9",
            },

            "& .truck-empty-row:hover": {
              backgroundColor: "#fcc9c9",
            },

            "& .truck-active-row": {
              backgroundColor: "#dbeafe",
            },

            "& .truck-active-row:hover": {
              backgroundColor: "#bfdbfe",
            },

            "& .truck-active-row .MuiDataGrid-cell": {
              borderBottom: "1px solid #cbd5e1",
            },

            "& .delivery-truck-closed-row": {
              backgroundColor: "#dcfce7",
            },

            "& .delivery-truck-closed-row:hover": {
              backgroundColor: "#bbf7d0",
            },

            "& .delivery-truck-closed-row .MuiDataGrid-cell": {
              borderBottom: "1px solid #bbf7d0",
            },

            "& .pickup-truck-closed-row": {
              backgroundColor: "#fef9e7",
            },

            "& .pickup-truck-closed-row:hover": {
              backgroundColor: "#fef3c7",
            },

            "& .pickup-truck-closed-row .MuiDataGrid-cell": {
              borderBottom: "1px solid #fde68a",
            },

            "& .MuiDataGrid-footerContainer": {
              borderTop: "1px solid #e2e8f0",
              backgroundColor: "#ffffff",
              minHeight: "52px",
              maxHeight: "52px",
              flexShrink: 0,
            },

            "& .MuiTablePagination-root": {
              color: "#475569",
              overflow: "hidden",
            },

            "& .MuiTablePagination-toolbar": {
              minHeight: "52px",
              paddingLeft: "16px",
              paddingRight: "16px",
            },

            "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows":
              {
                margin: 0,
                fontSize: "13px",
                color: "#475569",
              },

            "& .MuiDataGrid-columnSeparator": {
              color: "#cbd5e1",
            },

            "& .MuiDataGrid-columnSeparator:hover": {
              color: "#2563eb",
            },

            "& .MuiDataGrid-overlayWrapper": {
              minHeight: "160px",
            },
          }}
        />
      </div>
    </div>
  );
}
