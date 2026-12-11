export interface ProductOptionDTO {
  id: string;
  name: string;
  isActive: boolean;
}

export interface ProductGroupItemDTO {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  products: ProductOptionDTO[];
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductGroupMutationInput {
  name: string;
  description?: string | null;
  productIds: string[];
}
