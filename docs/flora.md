# Herbario de Hopping Dungeon

En el visor abre **? → Amazonia**, **Cascadas** o **Sabana**. Activa **Libre** para mirar las copas desde abajo. Prueba **? → Dosel** para mirar hacia el suelo en la misma zona de Amazonia. En el panel de cielo mueve la hora para ver cómo cambian las sombras.

| Suelo | Ramas |
| --- | --- |
| ![Pasto, flores y raíces](media/woods-floor.png) | ![Contraluz entre las ramas](media/woods-branches.png) |
| **Copas a unos 94 m** | **Bosque a unos 740 m** |
| ![Claro y dosel](media/woods-trees.png) | ![Bosque lejano](media/woods-high.png) |

Las capturas se hicieron con la versión sin conexión, en cámara libre y con el efecto de píxeles a 2×.

Abre **? → Herbario** para consultar la ecorregión de la cámara. El [catálogo independiente](https://hopping-dungeon-tierra-3d.davids-villamedianao.chatgpt.site/herbario.html) funciona sin WebGL. Toca cada ilustración para girarla. El enlace de fotos busca el nombre científico en Wikimedia Commons.

![Diez modelos de selva tropical húmeda en el herbario](media/flora-herbario.png)

## Cómo se distribuyen

Cesium aporta la geometría y el sistema de coordenadas del globo. La capa usa tres fuentes adicionales con distinta resolución.

- Las [ecorregiones RESOLVE 2017 de Dinerstein et al.](https://doi.org/10.1093/biosci/bix014), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), se rasterizaron a 0,025° y comprimieron por filas. Aportan el bioma y la región biogeográfica.
- [NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api) aporta la cobertura anual MODIS IGBP consultada para 2024 a 4096 × 2048. La máscara adicional de las cinco clases de bosque usa 32 768 × 16 384 celdas, unos 1,22 km por celda en el ecuador. Clasifica masas forestales y deja los detalles de cada claro a la generación local. El verdor relativo procede del promedio del NDVI de MODIS Terra de 2024 a 1024 × 512 preparado en [SpaceTime](https://github.com/osorio-ctrl/spacetime/blob/8723a72a79d9a54186538e3f5eebca30029cff88/tools/biosphere.py).
- El índice de registros de [GBIF](https://www.gbif.org/) usa las observaciones humanas CC0 de animales de 2024 procesadas por SpaceTime a 256 × 128. Es logarítmico y omite celdas con menos de 50 registros. Un cero puede indicar falta de muestreo. Los ejemplos de fauna se asignan por hábitat y, donde hay datos en el catálogo, por región biogeográfica. No se deducen poblaciones ni especies concretas del índice.

La cuadrícula terrestre tiene semillas fijas. Las manchas de distintas escalas dejan claros y árboles solitarios. Se comprueban el nivel del suelo, los lagos y la pendiente, y se reduce la densidad arbórea según la altitud y latitud. Los árboles de tundra solo pueden aparecer en celdas de transición clasificadas como bosque. En zonas urbanas, hielo y aguas abiertas se omite la capa. Los mapas globales pueden omitir franjas costeras estrechas. Las posiciones y especies son aproximaciones artísticas. Si falta una referencia regional, se usa el repertorio del bioma.

## Cómo se dibuja el bosque

Los troncos, raíces y ramas ocupan posiciones 3D. Cada rama sostiene grupos de partículas con siluetas de hojas, transparencias y nervaduras. El viento de la celda mueve las puntas y arrastra hojas sueltas. Hay variantes secas, caídas, con flores o con frutos. En bosque, la altura de referencia de cada especie se multiplica por un factor de 0,88 a 1,50. El pasto conserva su propio control.

El visor proyecta sombras aproximadas de copas, troncos y plantas según la dirección del Sol. En los primeros 44 metros de cada rayo de cámara toma hasta doce muestras de esa proyección para simular luz entre las hojas. En laderas muy inclinadas puede haber diferencias con el contorno real de una rama.

Los árboles individuales se distribuyen hasta 232 m alrededor del punto de observación en móvil y 296 m en escritorio. Para el sotobosque los radios son 58 y 80 m. Al alejarse se agrupan las copas en seis anillos hasta 33,5 km. [Ver el visor de follaje y las distancias de cada nivel](follaje.md). La vista regional usa la máscara satelital sobre el relieve y se atenúa entre 78 y 165 km de distancia. En órbita se conserva la vista original del planeta.

## Reproducción

Desde la raíz, con Python 3.11 o posterior, ejecuta `python scripts/flora.py` para regenerar las mallas y el catálogo a partir de [species.txt](../scripts/species.txt). Con `python scripts/forest_glb.py outputs/Flora-140-GLB.zip` se exportan los ejemplares estáticos en metros. Los GLB conservan las mallas base. El visor y el herbario generan el follaje de partículas en tiempo de ejecución. La animación se ejecuta en el shader de Cesium.

Los mapas están incluidos. Para volver a descargar y comprimir la máscara de bosque, ejecuta `python scripts/woodland.py` con curl, NumPy y Pillow. Para reconstruir los demás mapas se necesitan GDAL, NumPy y Pillow. Prepara una carpeta con los siguientes insumos y ejecuta `python scripts/biomes.py carpeta`.

- [Ecoregions2017.zip](https://storage.googleapis.com/teow2016/Ecoregions2017.zip) descomprimido, con el archivo SHP y sus auxiliares.
- [cover.png](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual&STYLES=&FORMAT=image/png&SRS=EPSG:4326&BBOX=-180,-90,180,90&WIDTH=4096&HEIGHT=2048&TIME=2024-01-01) e [igbp.xml](https://gibs.earthdata.nasa.gov/colormaps/v1.3/MODIS_IGBP_Land_Cover_Type.xml).
- `vegetation.map` y `fauna.map` de [SpaceTime](https://github.com/osorio-ctrl/spacetime/tree/8723a72a79d9a54186538e3f5eebca30029cff88/app/src/main/assets).

Para comprobar los datos y los dos niveles de detalle, ejecuta `npm test`. Para probar WebGL con Playwright y Chromium, ejecuta `npm run standalone`, `python tests/flora.py` y `python tests/woodland.py`. Se puede indicar la ruta del navegador mediante `CHROMIUM_PATH`.

## Inventario por bioma

Los nombres enlazan a búsquedas de fotografías de la especie de referencia.

### 01 · Selva tropical húmeda

Fauna típica del bioma · tucanes y primates, aves frugívoras, ranas arborícolas y polinizadores.

| Árboles | Otras plantas |
| --- | --- |
| [Ceiba](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Ceiba%20pentandra) · *Ceiba pentandra* | [Heliconia](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Heliconia%20rostrata) · *Heliconia rostrata* |
| [Castaño de Brasil](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Bertholletia%20excelsa) · *Bertholletia excelsa* | [Costus](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Costus%20woodsonii) · *Costus woodsonii* |
| [Cacao](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Theobroma%20cacao) · *Theobroma cacao* | [Helecho nido](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Asplenium%20nidus) · *Asplenium nidus* |
| [Iroko](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Milicia%20excelsa) · *Milicia excelsa* | [Bromelia escarlata](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Guzmania%20lingulata) · *Guzmania lingulata* |
| [Meranti rojo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Shorea%20leprosula) · *Shorea leprosula* | [Café silvestre](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Coffea%20canephora) · *Coffea canephora* |

### 02 · Bosque tropical seco

Fauna típica del bioma · iguanas, loros, pequeños mamíferos y abejas.

| Árboles | Otras plantas |
| --- | --- |
| [Guayacán amarillo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Handroanthus%20chrysanthus) · *Handroanthus chrysanthus* | [Lantana](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Lantana%20camara) · *Lantana camara* |
| [Palo borracho](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Ceiba%20speciosa) · *Ceiba speciosa* | [Bromelia de monte](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Bromelia%20pinguin) · *Bromelia pinguin* |
| [Bursera](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Bursera%20simaruba) · *Bursera simaruba* | [Pitahaya de mayo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Stenocereus%20pruinosus) · *Stenocereus pruinosus* |
| [Teca](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Tectona%20grandis) · *Tectona grandis* | [Jazmín de la India](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Ixora%20coccinea) · *Ixora coccinea* |
| [Flamboyán](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Delonix%20regia) · *Delonix regia* | [Aloe de Madagascar](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Aloe%20capitata) · *Aloe capitata* |

### 03 · Coníferas tropicales

Fauna típica del bioma · aves semilleras, ardillas, reptiles y mariposas.

| Árboles | Otras plantas |
| --- | --- |
| [Pino caribeño](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Pinus%20caribaea) · *Pinus caribaea* | [Zacatón](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Muhlenbergia%20macroura) · *Muhlenbergia macroura* |
| [Pino de ocote](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Pinus%20oocarpa) · *Pinus oocarpa* | [Agave de montaña](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Agave%20montana) · *Agave montana* |
| [Pino de Sumatra](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Pinus%20merkusii) · *Pinus merkusii* | [Salvia mexicana](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Salvia%20mexicana) · *Salvia mexicana* |
| [Pino chir](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Pinus%20roxburghii) · *Pinus roxburghii* | [Hedychium](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Hedychium%20spicatum) · *Hedychium spicatum* |
| [Pino de Montezuma](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Pinus%20montezumae) · *Pinus montezumae* | [Rododendro púrpura](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Rhododendron%20arboreum) · *Rhododendron arboreum* |

### 04 · Bosque templado mixto

Fauna típica del bioma · pájaros carpinteros, ciervos, zorros y ardillas.

| Árboles | Otras plantas |
| --- | --- |
| [Roble común](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Quercus%20robur) · *Quercus robur* | [Avellano](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Corylus%20avellana) · *Corylus avellana* |
| [Haya europea](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Fagus%20sylvatica) · *Fagus sylvatica* | [Helecho macho](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Dryopteris%20filix-mas) · *Dryopteris filix-mas* |
| [Arce rojo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Acer%20rubrum) · *Acer rubrum* | [Dedalera](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Digitalis%20purpurea) · *Digitalis purpurea* |
| [Abedul blanco](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Betula%20pendula) · *Betula pendula* | [Arándano alto](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Vaccinium%20corymbosum) · *Vaccinium corymbosum* |
| [Cerezo silvestre](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Prunus%20avium) · *Prunus avium* | [Fresa silvestre](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Fragaria%20vesca) · *Fragaria vesca* |

### 05 · Coníferas templadas

Fauna típica del bioma · córvidos, ciervos, ardillas y rapaces forestales.

| Árboles | Otras plantas |
| --- | --- |
| [Abeto rojo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Picea%20abies) · *Picea abies* | [Rododendro alpino](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Rhododendron%20ferrugineum) · *Rhododendron ferrugineum* |
| [Alerce europeo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Larix%20decidua) · *Larix decidua* | [Arándano europeo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Vaccinium%20myrtillus) · *Vaccinium myrtillus* |
| [Pino cembro](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Pinus%20cembra) · *Pinus cembra* | [Epilobio](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Chamaenerion%20angustifolium) · *Chamaenerion angustifolium* |
| [Abeto de Douglas](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Pseudotsuga%20menziesii) · *Pseudotsuga menziesii* | [Helecho espada](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Polystichum%20munitum) · *Polystichum munitum* |
| [Araucaria austral](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Araucaria%20araucana) · *Araucaria araucana* | [Calafate](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Berberis%20microphylla) · *Berberis microphylla* |

### 06 · Taiga

Fauna típica del bioma · alces, liebres, búhos y aves granívoras.

| Árboles | Otras plantas |
| --- | --- |
| [Pícea negra](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Picea%20mariana) · *Picea mariana* | [Arándano rojo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Vaccinium%20vitis-idaea) · *Vaccinium vitis-idaea* |
| [Pícea blanca](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Picea%20glauca) · *Picea glauca* | [Té del Labrador](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Rhododendron%20groenlandicum) · *Rhododendron groenlandicum* |
| [Alerce siberiano](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Larix%20sibirica) · *Larix sibirica* | [Gayuba](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Arctostaphylos%20uva-ursi) · *Arctostaphylos uva-ursi* |
| [Pino silvestre](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Pinus%20sylvestris) · *Pinus sylvestris* | [Mora ártica](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Rubus%20chamaemorus) · *Rubus chamaemorus* |
| [Álamo temblón](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Populus%20tremula) · *Populus tremula* | [Equiseto](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Equisetum%20sylvaticum) · *Equisetum sylvaticum* |

### 07 · Sabana tropical

Fauna típica del bioma · herbívoros de pastizal, rapaces, termitas y aves terrestres.

| Árboles | Otras plantas |
| --- | --- |
| [Acacia paraguas](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Vachellia%20tortilis) · *Vachellia tortilis* | [Pasto rojo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Themeda%20triandra) · *Themeda triandra* |
| [Baobab africano](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Adansonia%20digitata) · *Adansonia digitata* | [Pasto elefante](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Cenchrus%20purpureus) · *Cenchrus purpureus* |
| [Ipé del cerrado](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Handroanthus%20ochraceus) · *Handroanthus ochraceus* | [Flor de seda](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Calotropis%20procera) · *Calotropis procera* |
| [Palma moriche](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Mauritia%20flexuosa) · *Mauritia flexuosa* | [Canela de ema](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Vellozia%20squamata) · *Vellozia squamata* |
| [Eucalipto de Darwin](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Eucalyptus%20tetrodonta) · *Eucalyptus tetrodonta* | [Capim dourado](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Syngonanthus%20nitens) · *Syngonanthus nitens* |

### 08 · Pradera y estepa templada

Fauna típica del bioma · roedores excavadores, zorros y aves de pastizal.

| Árboles | Otras plantas |
| --- | --- |
| [Ombú](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Phytolacca%20dioica) · *Phytolacca dioica* | [Cortadera](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Cortaderia%20selloana) · *Cortaderia selloana* |
| [Espinillo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Vachellia%20caven) · *Vachellia caven* | [Verbena alta](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Verbena%20bonariensis) · *Verbena bonariensis* |
| [Álamo de las llanuras](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Populus%20deltoides) · *Populus deltoides* | [Equinácea](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Echinacea%20angustifolia) · *Echinacea angustifolia* |
| [Olmo siberiano](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Ulmus%20pumila) · *Ulmus pumila* | [Esparto plumoso](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Stipa%20pennata) · *Stipa pennata* |
| [Sauce criollo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Salix%20humboldtiana) · *Salix humboldtiana* | [Flechilla](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Nassella%20neesiana) · *Nassella neesiana* |

### 09 · Pastizal inundable

Fauna típica del bioma · garzas, anfibios, aves acuáticas y peces de humedal.

| Árboles | Otras plantas |
| --- | --- |
| [Ciprés de pantano](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Taxodium%20distichum) · *Taxodium distichum* | [Papiro](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Cyperus%20papyrus) · *Cyperus papyrus* |
| [Sauce blanco](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Salix%20alba) · *Salix alba* | [Totora](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Typha%20domingensis) · *Typha domingensis* |
| [Palma caranday](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Copernicia%20alba) · *Copernicia alba* | [Junco común](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Juncus%20effusus) · *Juncus effusus* |
| [Cambará](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Vochysia%20divergens) · *Vochysia divergens* | [Iris de pantano](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Iris%20pseudacorus) · *Iris pseudacorus* |
| [Palma del Senegal](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Phoenix%20reclinata) · *Phoenix reclinata* | [Pontederia](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Pontederia%20cordata) · *Pontederia cordata* |

### 10 · Pastizal de montaña

Fauna típica del bioma · rapaces de montaña, roedores y herbívoros de altura.

| Árboles | Otras plantas |
| --- | --- |
| [Queñua](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Polylepis%20incana) · *Polylepis incana* | [Frailejón](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Espeletia%20grandiflora) · *Espeletia grandiflora* |
| [Quishuar](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Buddleja%20incana) · *Buddleja incana* | [Ichu](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Jarava%20ichu) · *Jarava ichu* |
| [Enebro del Himalaya](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Juniperus%20indica) · *Juniperus indica* | [Lobelia gigante](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Lobelia%20deckenii) · *Lobelia deckenii* |
| [Hagenia](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Hagenia%20abyssinica) · *Hagenia abyssinica* | [Genciana alpina](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Gentiana%20acaulis) · *Gentiana acaulis* |
| [Abedul del Himalaya](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Betula%20utilis) · *Betula utilis* | [Yareta](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Azorella%20compacta) · *Azorella compacta* |

### 11 · Tundra y ecotono forestal

Fauna típica del bioma · aves migratorias, zorros árticos y pequeños mamíferos.

| Árboles | Otras plantas |
| --- | --- |
| [Abedul de montaña](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Betula%20pubescens) · *Betula pubescens* | [Sauce ártico](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Salix%20arctica) · *Salix arctica* |
| [Alerce de Dahuria](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Larix%20gmelinii) · *Larix gmelinii* | [Abedul enano](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Betula%20nana) · *Betula nana* |
| [Alerce americano](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Larix%20laricina) · *Larix laricina* | [Amapola ártica](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Papaver%20radicatum) · *Papaver radicatum* |
| [Pícea siberiana](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Picea%20obovata) · *Picea obovata* | [Algodón ártico](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Eriophorum%20vaginatum) · *Eriophorum vaginatum* |
| [Abeto balsámico](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Abies%20balsamea) · *Abies balsamea* | [Saxífraga púrpura](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Saxifraga%20oppositifolia) · *Saxifraga oppositifolia* |

### 12 · Bosque mediterráneo

Fauna típica del bioma · jabalíes, conejos, lagartos y aves de matorral.

| Árboles | Otras plantas |
| --- | --- |
| [Encina](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Quercus%20ilex) · *Quercus ilex* | [Lavanda](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Lavandula%20angustifolia) · *Lavandula angustifolia* |
| [Alcornoque](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Quercus%20suber) · *Quercus suber* | [Romero](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Salvia%20rosmarinus) · *Salvia rosmarinus* |
| [Pino piñonero](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Pinus%20pinea) · *Pinus pinea* | [Jara pringosa](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Cistus%20ladanifer) · *Cistus ladanifer* |
| [Olivo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Olea%20europaea) · *Olea europaea* | [Protea rey](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Protea%20cynaroides) · *Protea cynaroides* |
| [Peumo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Cryptocarya%20alba) · *Cryptocarya alba* | [Dedal de oro](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Eschscholzia%20californica) · *Eschscholzia californica* |

### 13 · Desierto y matorral xerófilo

Fauna típica del bioma · lagartos, serpientes, roedores nocturnos y escorpiones.

| Árboles | Otras plantas |
| --- | --- |
| [Árbol de Josué](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Yucca%20brevifolia) · *Yucca brevifolia* | [Nopal](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Opuntia%20engelmannii) · *Opuntia engelmannii* |
| [Palo verde](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Parkinsonia%20florida) · *Parkinsonia florida* | [Saguaro](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Carnegiea%20gigantea) · *Carnegiea gigantea* |
| [Palmera datilera](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Phoenix%20dactylifera) · *Phoenix dactylifera* | [Gobernadora](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Larrea%20tridentata) · *Larrea tridentata* |
| [Tamarugo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Prosopis%20tamarugo) · *Prosopis tamarugo* | [Coirón](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Pappostipa%20speciosa) · *Pappostipa speciosa* |
| [Mulga](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Acacia%20aneura) · *Acacia aneura* | [Aloe amargo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Aloe%20ferox) · *Aloe ferox* |

### 14 · Manglar

Fauna típica del bioma · cangrejos, garzas, peces juveniles y moluscos.

| Árboles | Otras plantas |
| --- | --- |
| [Mangle rojo](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Rhizophora%20mangle) · *Rhizophora mangle* | [Helecho de manglar](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Acrostichum%20aureum) · *Acrostichum aureum* |
| [Mangle negro](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Avicennia%20germinans) · *Avicennia germinans* | [Hibisco de mar](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Hibiscus%20tiliaceus) · *Hibiscus tiliaceus* |
| [Mangle blanco](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Laguncularia%20racemosa) · *Laguncularia racemosa* | [Verdolaga de playa](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Sesuvium%20portulacastrum) · *Sesuvium portulacastrum* |
| [Mangle asiático](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Rhizophora%20mucronata) · *Rhizophora mucronata* | [Acanthus de manglar](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Acanthus%20ilicifolius) · *Acanthus ilicifolius* |
| [Mangle gris](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Avicennia%20marina) · *Avicennia marina* | [Malvavisco costero](https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Kosteletzkya%20pentacarpos) · *Kosteletzkya pentacarpos* |
