"use client";
import { Pagination } from "@mui/material";
import React from "react";

const PaginationComponent = ({
  count,
  page,
  onChange,
}: {
  count: number;
  page: number;
  onChange: (event: React.ChangeEvent<unknown>, value: number) => void;
}) => {
  const handleChange = (event: React.ChangeEvent<unknown>, value: number) => {
    onChange(event, value);

    import("@/app/utils/scrollUtils").then((mod) => mod.scrollToTopRobust(0));
  };

  return (
    <Pagination
      count={count}
      page={page}
      onChange={handleChange}
      sx={{
        display: "flex",
        justifyContent: { xs: "center", md: "flex-end" },
        width: "100%",
        flexWrap: "wrap",
        "& .MuiPagination-ul": {
          justifyContent: { xs: "center", md: "flex-end" },
        }
      }}
      size="medium"
      siblingCount={typeof window !== 'undefined' && window.innerWidth < 600 ? 0 : 1}
      boundaryCount={typeof window !== 'undefined' && window.innerWidth < 600 ? 1 : 1}
    />
  );
};

export default PaginationComponent;
