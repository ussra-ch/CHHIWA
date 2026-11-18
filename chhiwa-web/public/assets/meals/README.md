# Menu pictures

Seventeen AI-generated illustrative menu photographs, created with the built-in
image-generation tool on 18 November 2026. Each picture was generated separately
from its fictional seed recipe. These are representative images, not photographs
of food served by a real restaurant.

Selected outputs were encoded as 768 × 768 JPEG files for local delivery. They
complement the three existing food images in the parent directory. The complete
slug mapping is in `src/meal-images.json`; preview recipes also reference the
files directly in `src/demo-catalog.json`.

Connected-mode staff photo URLs take priority. Seeded recipes without photo URLs
use the local mapping. The backend seed assigns matching URLs to new items and
fills only missing URLs on reruns, preserving staff photos and existing recipes.
