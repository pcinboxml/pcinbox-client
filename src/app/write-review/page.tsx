"use client";

import EmptyState from "../components/emptyState/EmptyState";
import { Rating } from "@mui/material";
import { useEffect, useState, type SyntheticEvent } from "react";
import useWriteReview from "./useWriteReview";
import { MdAutorenew } from "react-icons/md";
import styles from "./write-review.module.css";
import ImgWithFallback from "@/app/components/imageWithFallback/ImgWithFallback";
import useAuthGuard from "../hooks/useAuthGuard";
import AccountLoading from "../components/authGuard/AccountLoading";
import {
  FieldError,
  invalidFieldClass,
} from "../utils/formFieldValidation";

const WriteReview = () => {
  const { isAuthenticated } = useAuthGuard();
  const { setDataAddReview, handleAddReview, loadingAddReview, dataAddReview, fieldErrors, setFieldErrors } =
    useWriteReview();
  const [fullName, setFullName] = useState<string>("");
  const [idProduct, setIdProduct] = useState("");
  const [image_url, setImageUrl] = useState<string>("");
  const [description, setDescription] = useState<string>("");

  useEffect(() => {
    if (isAuthenticated !== true) return;

    const name = localStorage.getItem("name") ?? "";
    const lastname = localStorage.getItem("lastname") ?? "";

    if (name || lastname) {
      setFullName(`${name} ${lastname}`.trim());
    }

    const urlParams = new URLSearchParams(window.location.search);

    const idProduct = urlParams.get("idProduct");
    const imageUrl = urlParams.get("image_url");
    const descrip = urlParams.get("description");

    if (idProduct) {
      setIdProduct(idProduct);
      setDataAddReview((prev) => ({ ...prev, idProduct: idProduct }));
    }
    if (imageUrl) {
      setImageUrl(imageUrl);
    }
    if (descrip) {
      setDescription(descrip);
    }
  }, [isAuthenticated, setDataAddReview]);

  if (isAuthenticated === null) {
    return <AccountLoading label="Verificando sesión..." />;
  }

  if (!isAuthenticated) {
    return null;
  }

  return idProduct ? (