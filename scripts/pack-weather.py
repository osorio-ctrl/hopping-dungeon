"""python -m pip install eccodes numpy. Run from the repository root."""
from pathlib import Path
from urllib.request import urlretrieve
import numpy as np
import eccodes as grib

base = "https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.20261226/00/atmos/gfs.t00z.pgrb2.1p00.f003"
cache = Path("outputs/weather")
cache.mkdir(parents=True, exist_ok=True)
for name, suffix in [("gfs.grb", ""), ("gfs.20261226-00", ".idx")]:
    if not (cache/name).exists():
        urlretrieve(base + suffix, cache/name)
index = (cache/"gfs.20261226-00").read_text().splitlines()


def read(num, name):
    line = index[num-1].split(":")
    assert line[3] == name
    with (cache/"gfs.grb").open("rb") as f:
        f.seek(int(line[1]))
        msg = grib.codes_grib_new_from_file(f)
        assert [grib.codes_get(msg, key) for key in
                ("Ni", "Nj", "latitudeOfFirstGridPointInDegrees", "longitudeOfFirstGridPointInDegrees",
                 "validityDate", "validityTime")] == [360, 181, 90, 0, 20261226, 300]
        a = np.roll(grib.codes_get_values(msg).reshape(181, 360), 180, axis=1)
        print(num, name, grib.codes_get(msg, "units"), a.min(), a.max())
        grib.codes_release(msg)
        return a


for layer, (u, t, rh, cloud, z, p) in enumerate([
    (588, 581, 584, 636, 562, 1), (420, 414, 415, 416, 413, 419), (292, 286, 287, 288, 285, 291)
]):
    heights = np.rint(read(z, "HGT")+1000).astype("<u2")
    extra = 128+read(p, "DZDT")*64 if layer else read(p, "PRMSL")/100-900
    fields = [read(u, "UGRD")+128, read(u+1, "VGRD")+128, read(t, "TMP")-273.15+128,
              read(rh, "RH"), read(cloud, "TCDC"), extra, heights % 256, heights // 256]
    data = np.stack(fields, axis=-1).round().clip(0, 255).astype("u1")
    data.tofile(f"web/weather/gfs{layer}.bin")
