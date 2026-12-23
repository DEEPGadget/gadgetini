"""Boot splash: show the logo on the TFT until display_pannel.service takes over.

Run once at boot by display_logo.service. The orientation comes from [DISPLAY] in config.ini.
"""
import configparser
import os

from PIL import Image

from config import st7789, spi, cs_pin, dc_pin, reset_pin, BAUDRATE

HERE = os.path.dirname(os.path.abspath(__file__))

# 1.9" ST7789 panel: 170 x 320, shifted 35 columns in the controller's memory.
PANEL_WIDTH, PANEL_HEIGHT, PANEL_X_OFFSET = 170, 320, 35


def cover(image, size):
    """Scale the image until it covers size, then cut the overflow equally from both sides."""
    w, h = size
    if w * image.height < h * image.width:      # image is wider than the screen
        scaled = (image.width * h // image.height, h)
    else:
        scaled = (w, image.height * w // image.width)
    image = image.resize(scaled, Image.BICUBIC)
    left, top = (scaled[0] - w) // 2, (scaled[1] - h) // 2
    return image.crop((left, top, left + w, top + h))


def main():
    ini = configparser.ConfigParser()
    ini.read(os.path.join(HERE, "config.ini"))
    horizontal = ini.get("DISPLAY", "orientation", fallback="vertical").lower() == "horizontal"
    logo, rotation = ("logo_horizontal.jpg", 270) if horizontal else ("logo_vertical.jpg", 180)

    disp = st7789.ST7789(spi, rotation=rotation, width=PANEL_WIDTH, height=PANEL_HEIGHT,
                         x_offset=PANEL_X_OFFSET, cs=cs_pin, dc=dc_pin, rst=reset_pin,
                         baudrate=BAUDRATE)
    # At 90 and 270 degrees the screen is wider than it is tall.
    if disp.rotation % 180 == 90:
        size = (disp.height, disp.width)
    else:
        size = (disp.width, disp.height)

    disp.image(cover(Image.open(os.path.join(HERE, logo)).convert("RGB"), size))


if __name__ == "__main__":
    main()
